# MySQL Performance (MySQL 8.4 InnoDB)

Read this when: a MySQL or MariaDB query is slow, you are reading an `EXPLAIN` plan, choosing or fixing indexes, tuning InnoDB settings, or enabling the slow query log.

The project's existing configuration wins. Change one setting at a time, measure, and keep the change in version control or configuration management. Many details below differ on MariaDB; check its docs before applying them there.

## Workflow

1. **Find the slow query with data.** Use the slow query log or `performance_schema`, not a guess.
2. **Reproduce it with real parameters** on production-like data volume.
3. **Read the plan** with `EXPLAIN` (and `EXPLAIN ANALYZE` for actual timings).
4. **Fix the cause:** index, query shape, or schema. Tune server settings last.
5. **Measure again** and keep the before and after numbers.

## Reading EXPLAIN

- **Use `EXPLAIN FORMAT=TREE` or `EXPLAIN ANALYZE` on MySQL 8.** `ANALYZE` runs the query and shows actual rows and time per step; do not run it on a destructive statement you do not want executed.
- **Check `type`.** From best to worst: `const`, `eq_ref`, `ref`, `range`, `index`, `ALL`. `ALL` on a large table is a full scan.
- **Check `key` and `possible_keys`.** `key` is NULL when no index is used.
- **Compare `rows` to reality.** An estimate far from the actual count means stale statistics; run `ANALYZE TABLE`.
- **Read `Extra`.** `Using filesort` and `Using temporary` on large sets are costs to remove; `Using index` means a covering index; `Using where` alone is normal.
- **Check `key_len`.** It shows how many leading bytes of a composite index are used.

```sql
EXPLAIN ANALYZE
SELECT id, total_cents FROM orders
WHERE customer_id = 42 AND status = 'paid'
ORDER BY created_at DESC LIMIT 20;
```

## Index design for InnoDB

- **Remember the primary key is the clustered index.** Every secondary index entry stores the primary key, so a long primary key bloats all indexes. Prefer a compact `BIGINT`.
- **Order composite index columns:** equality columns first, then the range column, then sort columns. Columns after a range condition cannot narrow further.
- **Match the leftmost-prefix rule.** An index on `(a, b, c)` serves `a`, `a,b`, and `a,b,c`, not `b` alone.
- **Make `ORDER BY` use the index.** If the sort columns follow the equality columns in the index (and directions match, or use MySQL 8 descending indexes), `filesort` disappears.
- **Use covering indexes for hot reads.** Include every selected column so InnoDB reads only the index.
- **Do not wrap indexed columns in functions.** `WHERE YEAR(created_at) = 2026` ignores the index; use `created_at >= '2026-01-01' AND created_at < '2027-01-01'`. MySQL 8 supports functional indexes if rewriting is impossible.
- **Match types and collations in joins and comparisons.** A string compared to an integer, or a collation mismatch, prevents index use.
- **Use prefix indexes for long strings only when needed,** such as `INDEX (url(100))`; they cannot be covering.
- **Drop duplicate and unused indexes.** The `sys.schema_unused_indexes` and `sys.schema_redundant_indexes` views help find them.
- **Use invisible indexes to test a drop.** `ALTER TABLE t ALTER INDEX i INVISIBLE` hides it from the optimizer without deleting it.

```sql
-- Equality on customer_id and status, then sort by created_at
CREATE INDEX orders_customer_status_created_idx
  ON orders (customer_id, status, created_at);
```

## Query shape

- **Select only needed columns and add `LIMIT`.**
- **Avoid `OFFSET` for deep pages;** use keyset pagination (see `references/query-patterns.md`).
- **Avoid `SELECT COUNT(*)` on huge tables in hot paths.** InnoDB must scan an index; cache or estimate.
- **Rewrite `OR` across different columns** as `UNION ALL` when each branch can use its own index.
- **Use `EXISTS` instead of `IN (subquery)` or `COUNT`** for presence checks when the plan is poor.
- **Batch large writes** and commit between batches to limit undo log and lock time.

## InnoDB settings

Change these in the server configuration file and restart or set dynamically where the variable allows. Defaults are conservative; size to the machine.

- **`innodb_buffer_pool_size`:** the most important setting. On a dedicated database server, commonly 50% to 75% of RAM. Aim for the working set to fit; watch the buffer pool hit rate.
- **`innodb_redo_log_capacity`** (8.0.30+ and 8.4): total redo log size. A larger value smooths write bursts and checkpoints; too small causes flush stalls.
- **`innodb_flush_log_at_trx_commit`:** `1` (default) is fully durable. `2` flushes once per second and can lose about a second of transactions on a crash; use only when that loss is acceptable.
- **`innodb_flush_method`:** `O_DIRECT` avoids double buffering with the page cache; it is the default on Linux in 8.4, so check before changing it.
- **`innodb_io_capacity` and `innodb_io_capacity_max`:** tell InnoDB how many IOPS the storage can sustain for background flushing; the 8.4 default for `innodb_io_capacity` is 10000; lower or raise it to match the real storage.
- **`max_connections`:** keep it realistic and use a connection pool in the application; each connection uses memory.
- **`innodb_file_per_table`:** on by default; keep it so dropped tables free disk space.
- **Do not rely on the removed query cache.** It no longer exists in MySQL 8.

```sql
SHOW VARIABLES LIKE 'innodb_buffer_pool_size';
SET GLOBAL innodb_buffer_pool_size = 8 * 1024 * 1024 * 1024;  -- resizable online
```

## Slow query log

- **Enable it in production with a sensible threshold.** `slow_query_log = ON` and `long_query_time = 1` (seconds) to start; lower it as you fix things.
- **Log queries that skip indexes** with `log_queries_not_using_indexes = ON` only for investigation; it is noisy. Use `log_throttle_queries_not_using_indexes` to limit volume.
- **Summarize the log** with a tool such as `mysqldumpslow` or `pt-query-digest` to rank by total time, not just single slow runs. A cheap query run a million times often costs more than one slow report.
- **Use `performance_schema`.** The `events_statements_summary_by_digest` table and the `sys` schema (for example `sys.statement_analysis`) show top statements by latency and rows examined.
- **Look at rows examined vs rows sent.** A large gap means the query reads much more than it returns.

```sql
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 1;
```

## Locks and waiting

- **Check `SHOW ENGINE INNODB STATUS`** for the latest deadlock and for transactions waiting on locks.
- **Query `performance_schema.data_lock_waits`** (and `sys.innodb_lock_waits`) to see who blocks whom.
- **Find long-running transactions** in `information_schema.innodb_trx`; they hold locks and keep old row versions alive.
- **Set `innodb_lock_wait_timeout`** to a value your application can handle, and retry on timeout.

## Maintenance

- **Run `ANALYZE TABLE` after large data changes** so the optimizer has fresh statistics.
- **Avoid `OPTIMIZE TABLE` on big tables during traffic;** it rebuilds the table.
- **Watch disk and replication lag.** A lagging replica often means one large transaction or a missing primary key on a table.
- **Back up and test restores.** Performance work never replaces a tested backup.

## Example: fixing a slow list query

- **Symptom:** the orders list for one customer takes seconds; the plan shows `type: ref` on the `customer_id` index plus `Using filesort`.
- **Cause:** there is only a single-column index on `customer_id`, so MySQL reads every order of the customer and sorts them.
- **Fix:** add a composite index that ends with the sort column, so rows come out already ordered.
- **Check:** `EXPLAIN` now shows `type: ref` with the new key and no `filesort`; `EXPLAIN ANALYZE` shows far fewer rows read.
- **Then:** confirm write latency on the table did not regress, and drop the old single-column index if the new one covers it.

```sql
ALTER TABLE orders
  ADD INDEX orders_customer_created_idx (customer_id, created_at),
  ALGORITHM=INPLACE, LOCK=NONE;
```

## Connections and pooling

- **Use a connection pool in the application** and size it to what the server can run in parallel, not to the number of requests.
- **Close or release connections promptly.** Idle transactions keep locks and old row versions alive.
- **Watch `Threads_connected` and `Threads_running`.** High `Threads_running` means real contention; high `Threads_connected` with low running means too many idle clients.
- **Set sane timeouts** (`wait_timeout`) so abandoned connections are reclaimed.

## Anti-patterns

- Tuning `my.cnf` before looking at the slow queries -> fix queries and indexes first.
- An index on every column -> design composite indexes for real queries.
- `innodb_flush_log_at_trx_commit = 0` or `2` copied from a blog -> keep `1` unless data loss is accepted.
- `WHERE` with a function on the indexed column -> rewrite as a range.
- Huge `IN` lists or `OFFSET` pagination on big tables -> batches and keyset pagination.
- Random UUID primary keys on large InnoDB tables -> time-ordered keys or a `BIGINT`.

## Review checklist

- [ ] The slow query was identified from the slow log or `performance_schema`.
- [ ] `EXPLAIN` shows an index, no avoidable filesort or temporary table, and sane row estimates.
- [ ] Composite index order follows equality, range, sort.
- [ ] New indexes were tested for write cost, and unused ones removed.
- [ ] Server settings were changed one at a time and measured.
- [ ] The slow query log threshold and rotation are set.
- [ ] Statistics were refreshed with `ANALYZE TABLE` where plans looked wrong.

## Sources

- MySQL 8.4 reference, optimizing SQL statements and EXPLAIN output — https://dev.mysql.com/doc/refman/8.4/en/optimization.html
- MySQL 8.4 reference, optimization and indexes — https://dev.mysql.com/doc/refman/8.4/en/optimization-indexes.html
- MySQL 8.4 reference, InnoDB startup options and system variables — https://dev.mysql.com/doc/refman/8.4/en/innodb-parameters.html
- MySQL 8.4 reference, the slow query log — https://dev.mysql.com/doc/refman/8.4/en/slow-query-log.html
- Use The Index, Luke — https://use-the-index-luke.com
