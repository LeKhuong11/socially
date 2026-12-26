---
name: kl-databases
description: Schema design, indexes, safe migrations, query analysis with EXPLAIN, and transactions for MySQL/MariaDB and PostgreSQL. Use when a change adds or alters tables, writes non-trivial queries, or fixes slow database access.
user-invocable: true
category: stack
---

# Databases (MySQL and PostgreSQL)

## Detect first

- Which engine and version? Read the framework config, `docker-compose`, or
  migration files.
- How are migrations written (Laravel, Prisma, Drizzle, Knex, sqlx, raw SQL)?
  Always change schema through the project's migration tool.

## Schema design

- Every table has a primary key (`id BIGINT` auto-increment or UUID/ULID per
  project), plus `created_at` / `updated_at` when the project uses them.
- Normalize first; denormalize only for a measured read problem.
- Pick precise types: `DECIMAL` for money, `TIMESTAMP`/`timestamptz` for
  instants (store UTC), `BOOLEAN`, `TEXT` vs `VARCHAR(n)` by real limits, `JSON`
  /`jsonb` only for truly schemaless data.
- Constraints in the database: `NOT NULL`, `UNIQUE`, foreign keys with an
  explicit `ON DELETE`, `CHECK` where supported.
- Names: plural `snake_case` tables, `snake_case` columns, `<table>_id` foreign keys.

## Indexes

- Index foreign keys and columns used in `WHERE`, `JOIN`, `ORDER BY`.
- Composite index order: equality columns first, then range, then sort.
- Do not index everything: each index slows writes. Remove unused ones.
- Verify with `EXPLAIN` (MySQL) or `EXPLAIN (ANALYZE, BUFFERS)` (PostgreSQL):
  look for full scans on large tables, filesort, and row estimates far from reality.

## Safe migrations

1. Back up before any destructive or data-changing migration.
2. One logical change per migration, with a working rollback.
3. Large tables:
   - Add columns as nullable or with a constant default; backfill in batches;
     add `NOT NULL` afterwards.
   - PostgreSQL: `CREATE INDEX CONCURRENTLY`. MySQL 8: `ALGORITHM=INPLACE, LOCK=NONE`
     when supported.
   - Rename or drop in two deploys: stop using the column, then drop it.
4. Never edit a migration that has already run in a shared environment; add a new one.

## Queries

- Parameterized queries only; never build SQL by string concatenation.
- Select only needed columns; paginate (keyset pagination for large tables).
- Avoid N+1: join or batch-load related rows.
- Wrap multi-step writes in a transaction; keep transactions short; lock rows
  with `SELECT ... FOR UPDATE` only when needed.
- Run bulk updates and deletes in batches.

## Testing and checks

- Run migrations up and down on a fresh database in tests or CI.
- Test queries against the real engine (Docker), not SQLite, when behavior differs.

## Review checklist

- [ ] Migration is reversible and safe for the table size.
- [ ] Constraints and indexes match the queries.
- [ ] No string-built SQL.
- [ ] No unbounded `SELECT` on growing tables.
- [ ] Transactions around multi-step writes.
- [ ] Money uses integer minor units or `DECIMAL`; times stored in UTC.
- [ ] Backup plan stated for destructive changes.

## Common pitfalls

- Editing an applied migration instead of adding a new one.
- `OFFSET` pagination and `SELECT *` on growing tables.
- Calling external services inside a transaction.
- Read-then-update without a lock, version column, or atomic `UPDATE`.
- Trusting the same behavior on MySQL and PostgreSQL: isolation defaults and
  locking differ.

## References

Read only the file that matches the current work.

- `references/naming-conventions.md` — read when naming tables, columns, indexes, constraints, foreign keys, or migration files.
- `references/db-design.md` — read when modeling data: keys, relationships, soft delete, multi-tenant, or audit columns.
- `references/migrations.md` — read when changing the schema of a live table: locks, backfills, expand and contract, rollback.
- `references/query-patterns.md` — read when writing joins, pagination, upserts, CTEs, window functions, or fixing N+1 and batch jobs.
- `references/transactions-and-locking.md` — read when choosing an isolation level, locking rows, handling deadlocks, or making writes idempotent.
- `references/mysql-performance.md` — read when a MySQL/MariaDB query is slow: `EXPLAIN`, indexes, InnoDB settings, slow log.
- `references/postgresql-performance.md` — read when a PostgreSQL query is slow or the server needs tuning.
