# Safe Migrations (MySQL 8.4 and PostgreSQL)

Read this when: writing a migration for a table that is in use, adding a column or index to a large table, backfilling data, renaming or dropping something, or planning a rollback.

The project's migration tool and existing conventions win. Always change schema through that tool, never by hand on a shared database.

## Ground rules

- **Back up before any destructive or data-changing migration.** A rollback script cannot restore dropped data.
- **Keep one logical change per migration.** Small steps are easier to review, retry, and revert.
- **Never edit a migration that has run in a shared environment.** Add a new one.
- **Keep schema changes and data changes apart.** A long backfill inside a schema migration holds locks and transactions open.
- **Make migrations deterministic.** Do not depend on application models that will change later; use plain SQL or frozen helper code.
- **Run migrations up and down on a fresh database in CI.** It catches order and syntax problems early.
- **Test on production-sized data when the table is large.** A statement that takes 10 ms on a dev table can lock a large one for minutes.

## Know the lock cost first

Before writing the migration, state which lock the statement takes and for how long.

- **PostgreSQL:** most `ALTER TABLE` forms take `ACCESS EXCLUSIVE`, which blocks reads and writes. The lock is queued: a waiting `ALTER` blocks every query behind it. Set `lock_timeout` so a blocked migration fails instead of stalling traffic.
- **MySQL 8 InnoDB:** many operations support `ALGORITHM=INSTANT` or `INPLACE` with `LOCK=NONE`. State them explicitly so the statement fails rather than silently copying the table.
- **Metadata locks:** a long-running transaction can hold a lock that your DDL must wait for, and your DDL then blocks newcomers. Check for long transactions before running.

```sql
-- PostgreSQL: fail fast instead of queueing behind traffic
SET lock_timeout = '3s';
ALTER TABLE orders ADD COLUMN note TEXT;
-- MySQL 8: fail if the operation cannot run without a table copy
ALTER TABLE orders ADD COLUMN note TEXT, ALGORITHM=INSTANT;
```

## Adding columns

- **Add as nullable, or with a constant default.** PostgreSQL 11+ adds a column with a constant default without rewriting the table; volatile defaults (such as `random()`) still rewrite. MySQL 8 can add a column instantly in most cases.
- **Backfill in batches, then add `NOT NULL`.** Use a `CHECK (col IS NOT NULL) NOT VALID` plus `VALIDATE CONSTRAINT` in PostgreSQL to avoid a long scan under an exclusive lock, then set `NOT NULL`.
- **Do not add a column and rely on it in the same deploy.** Ship the schema first, then the code that reads it.

```sql
-- PostgreSQL: add NOT NULL without a long exclusive scan
ALTER TABLE orders ADD CONSTRAINT orders_note_nn CHECK (note IS NOT NULL) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT orders_note_nn;  -- takes a weaker lock
ALTER TABLE orders ALTER COLUMN note SET NOT NULL;      -- uses the validated check
ALTER TABLE orders DROP CONSTRAINT orders_note_nn;
```

## Indexes

- **PostgreSQL: use `CREATE INDEX CONCURRENTLY`.** It cannot run inside a transaction block, so configure the tool to run that migration without a wrapping transaction. A failed concurrent build leaves an invalid index; drop it and retry.
- **PostgreSQL: drop with `DROP INDEX CONCURRENTLY`.**
- **MySQL 8: add indexes online.** `ALTER TABLE ... ADD INDEX ..., ALGORITHM=INPLACE, LOCK=NONE` allows concurrent reads and writes.
- **Add foreign keys in two steps on PostgreSQL.** `ADD CONSTRAINT ... NOT VALID` first, then `VALIDATE CONSTRAINT`.
- **Create the supporting index before the foreign key or query that needs it.**

```sql
CREATE INDEX CONCURRENTLY orders_customer_id_idx ON orders (customer_id);
ALTER TABLE orders ADD CONSTRAINT orders_customer_id_fk
  FOREIGN KEY (customer_id) REFERENCES customers (id) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT orders_customer_id_fk;
```

## Backfills

- **Run backfills as separate, resumable jobs.** Not inside the schema migration.
- **Work in small batches by primary key range.** For example 1,000 to 10,000 rows per batch, committing each, with a short pause to let replicas and vacuum keep up.
- **Make every batch idempotent.** `UPDATE ... WHERE new_col IS NULL` can be re-run safely after a crash.
- **Avoid one giant `UPDATE`.** It holds locks, bloats the table in PostgreSQL, and builds a huge undo log in MySQL.
- **Watch replication lag and load.** Slow down or pause when they rise.
- **Verify afterward.** Count rows that still need work and compare totals before adding constraints.

```sql
UPDATE orders SET total_cents = ROUND(total * 100)
WHERE id BETWEEN 100000 AND 109999 AND total_cents IS NULL;
```

## Expand and contract

Use this for renames, type changes, and column or table splits. Each step is its own deploy.

1. **Expand:** add the new column, table, or index. Old code keeps working.
2. **Dual write:** deploy code that writes both old and new.
3. **Backfill:** copy old data into the new structure in batches.
4. **Switch reads:** deploy code that reads the new structure; keep dual write until stable.
5. **Contract:** stop writing the old structure, then drop it in a later migration.

- **Never rename a column or table in place on a busy system.** Old application instances still run during a deploy and will break. Use expand and contract, or accept downtime consciously.
- **Drop columns in two deploys.** First stop the code from using (and ORM from selecting) the column; drop it only after that code is live everywhere.
- **Change types the same way.** Add a new column of the new type, backfill, switch, drop. Changing a column type in place often rewrites the table.

## Deploy order

- **Additive schema first, code second.** New columns, tables, and indexes go out before the code that uses them.
- **Destructive schema last.** Drops go out after no running code touches the object.
- **Run migrations once per deploy, not on every app instance start.** Parallel runners race and can apply a step twice.
- **Keep migrations short-lived.** If one must be long, run it outside the normal deploy as a controlled operation with monitoring.
- **Announce risky migrations.** Name the table size, lock, expected duration, and rollback in the pull request.

## Rollback

- **Write a working `down` for every migration that can be reversed.** Test it.
- **State clearly when a migration is irreversible.** Dropping a column or deleting data cannot be undone by code; the plan is the backup.
- **Prefer roll-forward fixes in production.** Reverting a migration after data has been written can lose that data; a new corrective migration is often safer.
- **Keep the previous application version compatible with the new schema.** This lets you roll the code back without touching the schema.
- **Make destructive steps the last ones.** Drop only after the new path has proven itself.

## Per-tool notes

- **Laravel:** schema builder migrations run in a transaction on PostgreSQL by default. For `CREATE INDEX CONCURRENTLY`, set `public $withinTransaction = false;` on the migration class and use raw statements.
- **Prisma:** `prisma migrate dev` generates SQL you should read and edit before applying; use `migrate deploy` in production. Hand-edit the SQL for concurrent indexes and batched backfills.
- **Drizzle:** `drizzle-kit generate` writes SQL files you can review and edit; apply them with the `migrate` command or `drizzle-kit migrate`.
- **Knex:** call `knex.schema.raw(...)` for engine-specific statements and set `exports.config = { transaction: false }` for concurrent index builds.
- **Raw SQL tools (Flyway, sqlx, dbmate):** versioned files apply in order; mark non-transactional statements as the tool documents.
- **Safe-migration linters:** the `strong_migrations` catalogue (Rails) lists unsafe operations and their safe alternatives; its advice applies to any framework.

```php
// Laravel: allow CREATE INDEX CONCURRENTLY
public $withinTransaction = false;

public function up(): void
{
    DB::statement('CREATE INDEX CONCURRENTLY orders_customer_id_idx ON orders (customer_id)');
}
```

## Anti-patterns

- `ALTER TABLE` on a busy table with no `lock_timeout` -> set it and retry in a quiet window.
- Adding `NOT NULL` with a plain `ALTER` on a large PostgreSQL table -> use `NOT VALID` check, validate, then set.
- A single `UPDATE` over millions of rows -> batch by key range with commits.
- Renaming a live column in one deploy -> expand and contract.
- Editing an applied migration -> add a new migration.
- A migration that imports application models -> use SQL or a local snapshot of the schema.
- `down` that was never run -> run up and down in CI.

## Review checklist

- [ ] The lock level and duration are stated for each statement.
- [ ] Large-table changes use concurrent or online forms and a `lock_timeout`.
- [ ] New `NOT NULL` columns and foreign keys avoid long exclusive scans.
- [ ] Backfills run in batches, are idempotent, and live outside the schema migration.
- [ ] Renames and drops follow expand and contract across separate deploys.
- [ ] Rollback is tested, or the migration is marked irreversible with a backup plan.
- [ ] The previous app version still works with the new schema.

## Sources

- PostgreSQL documentation, ALTER TABLE — https://www.postgresql.org/docs/current/sql-altertable.html
- PostgreSQL documentation, CREATE INDEX (building indexes concurrently) — https://www.postgresql.org/docs/current/sql-createindex.html
- MySQL 8.4 reference, online DDL operations — https://dev.mysql.com/doc/refman/8.4/en/innodb-online-ddl-operations.html
- strong_migrations (safe migration catalogue) — https://github.com/ankane/strong_migrations
