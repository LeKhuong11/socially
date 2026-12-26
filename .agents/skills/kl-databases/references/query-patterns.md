# Query Patterns (MySQL 8.4 and PostgreSQL)

Read this when: writing a non-trivial query, adding pagination, doing an upsert, using a CTE or window function, or fixing an N+1 or a slow batch job.

The project's existing data-access layer and ORM conventions win. Use raw SQL for what the ORM cannot express well, and keep it parameterized.

## Parameterize everything

- **Use bound parameters, never string concatenation.** It prevents SQL injection and lets the server reuse plans.
- **Bind values, not identifiers.** Table and column names cannot be parameters; pick them from an allow-list in code.
- **Build dynamic `IN` lists with one placeholder per value** (or `= ANY($1)` with an array in PostgreSQL).

```sql
-- PostgreSQL
SELECT id, email FROM users WHERE id = ANY($1) AND status = $2;
-- MySQL (placeholders)
SELECT id, email FROM users WHERE id IN (?, ?, ?) AND status = ?;
```

## Select only what you need

- **Name columns instead of `SELECT *`.** It reduces I/O, keeps covering indexes usable, and stops schema changes from breaking callers.
- **Add `LIMIT` to any query that can grow.** An unbounded read on a growing table is a latent outage.
- **Filter in the database, not in application code.** Fetching rows to discard them wastes network and memory.
- **Use `EXISTS` for presence checks.** `SELECT 1 ... LIMIT 1` or `EXISTS (...)` beats `COUNT(*) > 0`.

## Joins

- **Join on indexed columns, usually foreign keys.** Check both sides have an index on the join key.
- **Use `INNER JOIN` when the relation must exist and `LEFT JOIN` when it may not.** A `WHERE` on the right table of a `LEFT JOIN` turns it into an inner join; put that condition in `ON`.
- **Prefer `JOIN` or `EXISTS` over a correlated subquery in the select list** when it runs per row on large sets.
- **Beware row multiplication.** Joining two one-to-many relations multiplies rows. Aggregate each side in a subquery first, or query them separately.
- **Use `NOT EXISTS` over `NOT IN`.** `NOT IN` returns no rows if the subquery yields a NULL.

```sql
-- Keeps customers with no orders
SELECT c.id, o.id AS order_id
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid';
```

## Pagination

- **Use keyset (seek) pagination for large or fast-growing tables.** It stays fast on deep pages because it uses an index, unlike `OFFSET`, which reads and discards all skipped rows.
- **Order by a unique, indexed key.** Add the primary key as a tiebreaker so pages are stable.
- **Use `OFFSET` only for small, bounded lists** where users need page numbers.
- **Fetch `limit + 1` rows to know if there is a next page.** Avoid a separate `COUNT(*)` unless the total is needed; counts on big tables are slow.
- **Return an opaque cursor** that encodes the last sort key values.

```sql
-- Keyset: next page after (created_at, id) of the last row seen
SELECT id, title, created_at
FROM posts
WHERE (created_at, id) < ($1, $2)
ORDER BY created_at DESC, id DESC
LIMIT 21;
```

Row-value comparison `(a, b) < (x, y)` works in PostgreSQL and MySQL 8, but MySQL may not use an index for it as well as for an equivalent `a < x OR (a = x AND b < y)` form; check with `EXPLAIN`.

## Upserts

- **Use the engine's native upsert.** It is atomic and avoids the race of select-then-insert.
- **Back it with a unique constraint.** Without one the conflict clause never fires.
- **Update only what should change, and write the intent.** Do not overwrite columns with stale values.
- **Know the lock effects.** An upsert takes row locks; concurrent upserts on the same key serialize.

```sql
-- PostgreSQL
INSERT INTO page_views (page_id, day, views)
VALUES ($1, $2, 1)
ON CONFLICT (page_id, day) DO UPDATE SET views = page_views.views + 1;
-- MySQL 8.4
INSERT INTO page_views (page_id, day, views)
VALUES (?, ?, 1) AS new
ON DUPLICATE KEY UPDATE views = page_views.views + 1;
```

For insert-if-absent, use `ON CONFLICT DO NOTHING` (PostgreSQL) or `INSERT IGNORE` (MySQL, which also swallows other errors; prefer `ON DUPLICATE KEY UPDATE id = id`).

## CTEs and subqueries

- **Use a CTE to name a step and make a query readable.** Do not use it as a performance tool by default.
- **Know the version behavior.** PostgreSQL 12+ inlines a non-recursive CTE that is referenced once and has no side effects; use `MATERIALIZED` or `NOT MATERIALIZED` to force a choice. MySQL 8 supports CTEs and may merge or materialize them.
- **Use `WITH RECURSIVE` for hierarchies and graph walks.** Add a depth limit or cycle guard.
- **Use data-modifying CTEs (PostgreSQL) for multi-step writes.** `WITH moved AS (DELETE ... RETURNING *) INSERT ...` runs as one statement.
- **Prefer a plain join over a CTE when it is just as clear.**

```sql
WITH RECURSIVE tree AS (
  SELECT id, parent_id, 1 AS depth FROM categories WHERE id = $1
  UNION ALL
  SELECT c.id, c.parent_id, t.depth + 1
  FROM categories c JOIN tree t ON c.parent_id = t.id
  WHERE t.depth < 10
)
SELECT * FROM tree;
```

## Window functions

- **Use windows for ranking, running totals, and per-group comparisons** without collapsing rows. Both engines support them (MySQL 8+).
- **Choose the right ranking function.** `ROW_NUMBER()` is unique per row, `RANK()` leaves gaps on ties, `DENSE_RANK()` does not.
- **Get the latest row per group** with `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ... DESC) = 1` in a subquery, or `DISTINCT ON` in PostgreSQL.
- **Set the frame explicitly for running totals.** Use `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`; the default frame uses `RANGE` and treats ties as peers.
- **Index the partition and order columns** when the data is large.

```sql
SELECT id, customer_id, total_cents
FROM (
  SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn
  FROM orders o
) latest
WHERE rn = 1;
```

## N+1 queries

- **Spot it:** one query to load a list, then one more per row to load a relation. Query logs show the same statement repeated with different ids.
- **Fix with eager loading.** Use the ORM's `with`, `include`, or `select_related` equivalent.
- **Or batch-load with one `IN`/`ANY` query** and map results by key in code.
- **Or join** when you need columns from both sides in one result.
- **Add a test that asserts the query count** for hot endpoints so regressions fail in CI.

```sql
-- Instead of N queries: SELECT * FROM comments WHERE post_id = ?
SELECT * FROM comments WHERE post_id = ANY($1);  -- PostgreSQL
SELECT * FROM comments WHERE post_id IN (?, ?, ?);  -- MySQL
```

## Batching writes

- **Insert many rows with one multi-row statement** rather than one round trip per row. Keep each batch to a few hundred or thousand rows to stay under packet and parameter limits (PostgreSQL allows 65,535 bind parameters per statement).
- **Update and delete in batches** by key range with a commit between batches to limit lock time and undo or WAL growth.
- **Use `COPY` (PostgreSQL) or `LOAD DATA` (MySQL)** for large imports.
- **Make batch jobs resumable and idempotent.** Track the last processed key.
- **Run bulk statements in a transaction only when they must be atomic.** Otherwise commit per batch.

```sql
-- PostgreSQL
DELETE FROM events
WHERE id IN (SELECT id FROM events WHERE created_at < $1 ORDER BY id LIMIT 5000);
-- MySQL: LIMIT is not allowed in an IN subquery; delete directly
DELETE FROM events WHERE created_at < ? ORDER BY id LIMIT 5000;
```

## Counting and aggregates

- **Avoid exact `COUNT(*)` on huge tables on hot paths.** Use an estimate, a cached counter, or limit the count (`SELECT COUNT(*) FROM (SELECT 1 FROM t LIMIT 1001) x`).
- **Filter before grouping** with `WHERE`; use `HAVING` only for conditions on aggregates.
- **Pre-aggregate** into a summary table or materialized view when the same report runs often and slight staleness is acceptable.

## Anti-patterns

- `SELECT *` in application queries -> list the columns.
- `OFFSET 100000` -> keyset pagination.
- Select-then-insert for uniqueness -> native upsert with a unique constraint.
- A query per row in a loop -> eager load, `IN`, or join.
- `NOT IN (subquery)` -> `NOT EXISTS`.
- Functions on indexed columns in `WHERE` (`WHERE DATE(created_at) = ...`) -> compare against a range so the index can be used.
- Leading wildcard `LIKE '%term'` on a big table -> full-text search or a trigram index (`pg_trgm` in PostgreSQL).

## Review checklist

- [ ] All values are bound parameters; dynamic identifiers come from an allow-list.
- [ ] Queries name their columns and are bounded.
- [ ] Join keys and sort keys are indexed; `EXPLAIN` was checked for large tables.
- [ ] Deep pagination uses keyset, with a unique tiebreaker.
- [ ] Upserts rely on a unique constraint.
- [ ] No N+1 on list endpoints; bulk work runs in batches.
- [ ] Conditions on indexed columns are sargable (no function wrapped around the column).

## Sources

- PostgreSQL documentation, queries: WITH queries and window functions — https://www.postgresql.org/docs/current/queries-with.html
- PostgreSQL documentation, INSERT ... ON CONFLICT — https://www.postgresql.org/docs/current/sql-insert.html
- MySQL 8.4 reference, INSERT ... ON DUPLICATE KEY UPDATE — https://dev.mysql.com/doc/refman/8.4/en/insert-on-duplicate.html
- MySQL 8.4 reference, window functions — https://dev.mysql.com/doc/refman/8.4/en/window-functions.html
- Use The Index, Luke (pagination, indexing) — https://use-the-index-luke.com
