# Database Design

Read this when: shaping data before writing queries, such as schema design, table design, document modeling, analytics models, or storage trade-offs.

## Start With The Workload

Classify the primary workload before choosing a model:

| Workload | Optimize For | Common Shape |
| --- | --- | --- |
| OLTP | Correct writes, constraints, transactions | Normalized relational tables |
| OLAP | Scans, aggregations, reporting | Fact and dimension tables |
| Document workflow | Locality, flexible nested data | MongoDB collections with embedded documents |
| Event history | Append-only audit and replay | Events plus projected read models |

Ask for expected write rate, read paths, retention, reporting needs, and consistency requirements. Do not pick MongoDB or PostgreSQL only from preference; pick from access patterns and integrity needs.

## Relational Schema Checklist

- Name entities as nouns and join tables by the relationship they represent.
- Put stable identity in primary keys and business uniqueness in unique constraints.
- Use foreign keys when orphaned data would be a bug.
- Keep money, quantities, and timestamps in precise types; avoid floats for money.
- Model many-to-many relationships explicitly with a join table and useful metadata columns.
- Add indexes for proven query predicates, joins, ordering, and uniqueness.
- Document migration and rollback steps for destructive changes.

## Document Model Checklist

- Embed data that is read and written with the parent and has bounded size.
- Reference data that grows without bound, is shared by many parents, or needs independent lifecycle rules.
- Keep frequently queried fields at predictable paths and index them.
- Avoid large arrays that are updated concurrently or unbounded over time.
- Treat schema validation as part of the application contract, even when the database is flexible.

## Analytics Model Checklist

- Define grain first: one row per what event or measurement.
- Separate facts from dimensions.
- Preserve source identifiers and ingestion timestamps for traceability.
- Precompute only when query cost or latency justifies it.
- Version derived metrics so reports can explain historical changes.

## Review Questions

1. What are the top five reads and writes this design must support?
2. Which invariants must the database enforce, not just the application?
3. What data can grow without bound?
4. What must be restorable from backups or audit logs?
5. Which fields are sensitive, regulated, or subject to deletion requests?

## Primary keys

The project's existing key strategy wins; match it before choosing anything below.

- **Give every table a primary key.** Replication, ORMs, and deletes by identity all rely on it.
- **Default to `BIGINT` identity or auto-increment.** It is small, ordered, and fast to join. In PostgreSQL prefer `GENERATED ALWAYS AS IDENTITY` over `serial` for new tables; in MySQL use `BIGINT UNSIGNED AUTO_INCREMENT`.
- **Use UUID or ULID when ids are created outside the database or must not be guessable.** Prefer a time-ordered variant (UUIDv7, ULID); random UUIDv4 primary keys scatter inserts across the index and hurt write locality, especially in InnoDB where the primary key is the clustered index.
- **Do not expose sequential ids as the only access control.** If ids appear in URLs, check ownership in the query, or add a public random identifier column.
- **Use a natural key only when it is truly immutable and unique.** Country codes can be natural keys; emails and usernames change, so keep them as unique columns instead.
- **Use composite keys for pure join tables.** `PRIMARY KEY (user_id, role_id)` blocks duplicates; add a surrogate `id` only if other tables reference the row.

```sql
-- PostgreSQL
CREATE TABLE users (
  id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE
);
-- MySQL
CREATE TABLE users (
  id    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE
);
```

## Relationships

- **One-to-many:** put the foreign key on the "many" side and index it. `orders.customer_id` references `customers.id`.
- **One-to-one:** put a unique foreign key on the dependent side, or share the primary key. Use it to split rarely read or sensitive columns, not by habit.
- **Many-to-many:** use a join table with two foreign keys, a composite primary key, and any attributes of the link (`role`, `joined_at`).
- **Self-reference:** use a nullable `parent_id` for trees of modest depth. For deep or frequently queried trees, consider a closure table or PostgreSQL recursive CTEs; do not reach for them for a two-level hierarchy.
- **Polymorphic references** (`commentable_type` + `commentable_id`) cannot have a real foreign key. Prefer one nullable foreign key per target with a `CHECK` that exactly one is set, or separate tables, when integrity matters.
- **Choose `ON DELETE` on purpose.** `RESTRICT` (or `NO ACTION`) protects data; `CASCADE` fits owned children such as `order_items`; `SET NULL` fits optional links. Never leave the default unexamined.

Table-level `FOREIGN KEY` works in both engines; MySQL ignores inline `REFERENCES` on a column. Foreign key columns must match the referenced key type (use `BIGINT UNSIGNED` in MySQL when the key is unsigned, plain `BIGINT` in PostgreSQL).

```sql
CREATE TABLE order_items (
  order_id   BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity   INT NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, product_id),
  FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT
);
```

## Types and nullability

- **Make columns `NOT NULL` unless absence is meaningful.** NULL has three-valued logic and surprises in comparisons, `NOT IN`, and unique constraints.
- **Store money as integer minor units or `DECIMAL(p, s)`.** Never `FLOAT` or `DOUBLE`.
- **Store instants as UTC.** Use `timestamptz` in PostgreSQL. In MySQL `DATETIME` has no time zone conversion while `TIMESTAMP` converts and has a limited range; decide once and document it.
- **Use `TEXT` in PostgreSQL unless a length limit is a real rule.** In MySQL pick `VARCHAR(n)` sized to the data, and remember index prefix limits.
- **Use enums or lookup tables for closed sets.** A `CHECK` constraint or a lookup table with a foreign key is easier to change than a native enum in either engine.
- **Use `jsonb` (PostgreSQL) or `JSON` (MySQL) for genuinely variable data.** Keep fields you filter, join, or constrain as real columns.

## Soft delete

Soft delete is not free. Use it only when the business needs undelete, retention, or audit trails.

- **Add `deleted_at TIMESTAMP NULL`, not a boolean.** The timestamp records when and keeps ordering.
- **Make every read path filter it.** Prefer a view or the ORM's global scope so no query forgets it.
- **Rework unique constraints.** A deleted row still holds its unique value. In PostgreSQL use a partial index `WHERE deleted_at IS NULL`; in MySQL a unique key that includes `deleted_at` does not help, because NULLs are distinct, so use a stored generated column that is NULL for deleted rows (or a functional index, MySQL 8.0.13+) and make that unique.
- **Plan hard deletion.** Privacy requests and storage growth still require real deletes after a retention period.
- **Consider an archive table instead.** Moving deleted rows to `<table>_archive` keeps the hot table clean and indexes small.

```sql
CREATE UNIQUE INDEX users_email_active_uniq
  ON users (email) WHERE deleted_at IS NULL;  -- PostgreSQL
-- MySQL 8: NULL for deleted rows, so only active emails must be unique
ALTER TABLE users
  ADD COLUMN email_active VARCHAR(255)
    AS (IF(deleted_at IS NULL, email, NULL)) STORED,
  ADD UNIQUE KEY users_email_active_uniq (email_active);
```

## Multi-tenant data

- **Choose the isolation model first.** Options: a database per tenant (strongest isolation, most operations), a schema per tenant (middle), or a shared schema with a `tenant_id` column (cheapest, needs discipline). Start with shared schema unless contracts or scale demand more.
- **Put `tenant_id` on every tenant-owned table and make it `NOT NULL`.** Include it in composite unique keys, such as `UNIQUE (tenant_id, slug)`.
- **Lead indexes with `tenant_id` for tenant-scoped queries.** Most queries filter by it first.
- **Enforce the filter in one place.** Use a repository layer, an ORM global scope, or PostgreSQL row-level security (`CREATE POLICY` with `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Do not rely on every developer remembering `WHERE tenant_id = ?`.
- **Make cross-tenant foreign keys impossible.** Use composite foreign keys `(tenant_id, parent_id)` where a child must belong to the same tenant as its parent.
- **Test isolation.** Add a test that a user from tenant A cannot read tenant B rows.

## Audit columns and history

- **Add `created_at` and `updated_at` to mutable business tables.** Set them in the application or with defaults; in MySQL `ON UPDATE CURRENT_TIMESTAMP` maintains `updated_at`, in PostgreSQL use a trigger or the ORM.
- **Add `created_by` and `updated_by` when accountability matters.** Store the user id, not a name.
- **Use an append-only audit table for sensitive changes.** Columns: entity, entity id, action, actor, changed fields (often `jsonb`), `occurred_at`. Never update or delete rows in it.
- **Keep audit tables out of the hot path.** Write them in the same transaction as the change, and partition or archive by time as they grow.
- **Use temporal history only when queries need "as of" views.** Otherwise an audit log is simpler.

## Anti-patterns

- A single `data` JSON column that holds the whole model -> model real columns for fields you query or constrain.
- Entity-attribute-value tables for ordinary fields -> use columns, or `jsonb` for the variable part.
- Comma-separated ids in one column -> use a join table.
- Foreign keys left out "for speed" -> add them; index the column; measure before removing.
- Soft delete on every table by default -> apply only where undelete or audit is required.
- `tenant_id` filtered only in application code with no test -> centralize the filter and test isolation.
- Float columns for money -> integer minor units or `DECIMAL`.

## Review checklist

- [ ] Primary key strategy matches the project; join tables use composite keys.
- [ ] Every foreign key has an explicit `ON DELETE` and an index.
- [ ] Money is exact; timestamps are stored in UTC; NULLs are deliberate.
- [ ] Soft delete, if used, is handled by unique indexes and every read path.
- [ ] Tenant-owned tables carry `tenant_id` and the filter is enforced centrally.
- [ ] Audit columns exist where accountability is required and audit rows are append-only.
- [ ] Growth, retention, and deletion paths are stated for large or sensitive tables.

## Sources

- PostgreSQL documentation, data definition and constraints — https://www.postgresql.org/docs/current/ddl.html
- PostgreSQL documentation, row security policies — https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- MySQL 8.4 reference, data types — https://dev.mysql.com/doc/refman/8.4/en/data-types.html
- MySQL 8.4 reference, clustered and secondary indexes — https://dev.mysql.com/doc/refman/8.4/en/innodb-index-types.html
