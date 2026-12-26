# Transactions and Locking (MySQL 8.4 InnoDB and PostgreSQL)

Read this when: wrapping multi-step writes in a transaction, choosing an isolation level, locking rows, debugging a deadlock or lock wait, or making a write safe to retry.

The project's existing transaction helpers and conventions win. Use the framework's transaction API instead of raw `BEGIN`/`COMMIT` when one exists.

## When to use a transaction

- **Wrap every multi-statement write that must succeed or fail together.** Creating an order and its items, moving money between accounts, and updating a row plus its audit entry are all examples.
- **A single statement is already atomic.** Do not wrap one `INSERT` or `UPDATE` in a transaction for safety.
- **Keep transactions short.** Do the reads, validation, and network calls first; open the transaction, write, commit. A long transaction holds locks, blocks vacuum or purge, and grows undo or WAL.
- **Never call external services inside a transaction.** An HTTP call that hangs holds your locks. Write an outbox row in the transaction and send after commit.
- **Always roll back on error.** Use the framework's closure form, which commits on success and rolls back on exception.
- **Do not catch and swallow a database error inside a transaction.** In PostgreSQL the transaction is aborted after an error and every later statement fails until rollback.

```php
// Laravel: commits on success, rolls back on exception, retries deadlocks 3 times
DB::transaction(function () use ($from, $to, $amount) {
    $from->decrement('balance_cents', $amount);
    $to->increment('balance_cents', $amount);
}, 3);
```

## Isolation levels

- **Know your default.** PostgreSQL defaults to `READ COMMITTED`; MySQL InnoDB defaults to `REPEATABLE READ`. The same code can behave differently on each.
- **`READ COMMITTED`:** each statement sees data committed before it started. Two reads in one transaction can differ (non-repeatable read).
- **`REPEATABLE READ`:** InnoDB reads from a snapshot taken at the first read. PostgreSQL also uses a snapshot, and fails an update of a row changed by a concurrent transaction with a serialization error you must retry.
- **`SERIALIZABLE`:** PostgreSQL uses predicate tracking and may abort transactions with a serialization failure; the application must retry. InnoDB turns plain reads into shared-lock reads.
- **Use the lowest level that is correct.** Raise it for a specific transaction that needs it, not globally.
- **PostgreSQL has no real `READ UNCOMMITTED`;** it behaves as `READ COMMITTED`.
- **Retry on serialization failures and deadlocks.** In PostgreSQL the SQLSTATEs are `40001` and `40P01`; in MySQL errors 1213 (deadlock) and 1205 (lock wait timeout).

```sql
-- PostgreSQL
BEGIN ISOLATION LEVEL SERIALIZABLE;
-- ... reads and writes ...
COMMIT;
-- MySQL: applies to the next transaction only
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
START TRANSACTION;
```

## Row locks

- **Use `SELECT ... FOR UPDATE` to read a row you are about to change** and need no one else to change meanwhile. Check-then-update without a lock is a race.
- **Lock the fewest rows, by primary key or unique index.** In InnoDB a locking read on a non-indexed condition can lock many rows or gaps.
- **Use `FOR SHARE` (PostgreSQL) or `FOR SHARE`/`LOCK IN SHARE MODE` (MySQL) when you only need the row to stay unchanged.**
- **Use `SKIP LOCKED` for job queues.** Workers claim distinct rows without waiting on each other. Both engines support it (MySQL 8+).
- **Use `NOWAIT` to fail immediately** instead of waiting when you would rather report "busy".
- **Prefer an atomic `UPDATE` over read-modify-write.** `UPDATE accounts SET balance_cents = balance_cents - 100 WHERE id = 1 AND balance_cents >= 100` needs no explicit lock, and the affected-row count tells you if it worked.

```sql
-- Claim one pending job without blocking other workers
SELECT id, payload FROM jobs
WHERE status = 'pending'
ORDER BY id
LIMIT 1
FOR UPDATE SKIP LOCKED;
```

## Lock ordering and deadlocks

- **Acquire locks in a consistent order.** If every transaction locks accounts in ascending id order, two of them cannot wait on each other in a cycle.
- **Touch rows in the same order across code paths.** Sort ids before updating many rows.
- **Keep the locked set small and the time short.** Fewer, shorter locks mean fewer collisions.
- **Expect deadlocks and retry.** Both engines detect them and abort one transaction; the application must catch it and retry the whole transaction, not just the failing statement.
- **Read the evidence.** PostgreSQL logs deadlock details (enable `log_lock_waits` for slow waits). MySQL shows the latest deadlock in `SHOW ENGINE INNODB STATUS`, and `innodb_print_all_deadlocks` logs all of them.
- **Add missing indexes.** In InnoDB, an update without a usable index scans and locks many rows, causing deadlocks that vanish once the index exists.

```sql
-- Update in a stable order
UPDATE accounts SET balance_cents = balance_cents + 100 WHERE id IN (1, 7) ORDER BY id;  -- MySQL
```

## Optimistic locking

Use optimistic locking when conflicts are rare and holding a lock across user think time is not acceptable.

- **Add a `version` integer (or rely on `updated_at`) to the row.** Increment it on every update.
- **Update with the version in the `WHERE` clause.** If the affected-row count is 0, someone else changed it; reload and retry or report a conflict.
- **Return a conflict error (for example HTTP 409)** so the client can refetch.
- **Use pessimistic locks instead when conflicts are frequent.** Constant retries cost more than waiting.

```sql
UPDATE documents
SET body = $1, version = version + 1
WHERE id = $2 AND version = $3;  -- 0 rows affected means a conflict
```

## Idempotency

- **Make writes that can be retried safe to repeat.** Network retries, queue redelivery, and deadlock retries all re-run your code.
- **Use a client-supplied idempotency key with a unique constraint.** Insert the key first; if it already exists, return the stored result.
- **Use upserts or `ON CONFLICT DO NOTHING`** so a duplicate does not raise an error mid-transaction.
- **Store the key and the result in the same transaction as the work.** A crash then leaves both or neither.
- **Use natural uniqueness where it exists,** such as `UNIQUE (order_id, payment_provider_ref)`.

```sql
INSERT INTO payments (idempotency_key, order_id, amount_cents)
VALUES ($1, $2, $3)
ON CONFLICT (idempotency_key) DO NOTHING
RETURNING id;  -- no row returned means it was already processed
```

## Advisory and table locks

- **Use advisory locks for application-level mutual exclusion** such as one cron runner at a time. PostgreSQL has `pg_advisory_xact_lock(key)`, released at transaction end; MySQL has `GET_LOCK(name, timeout)`, which is session-scoped: commit and rollback do not release it, so always call `RELEASE_LOCK(name)` (also in error paths).
- **Prefer transaction-scoped locks** so a crash or rollback cannot leak them.
- **Avoid explicit `LOCK TABLE`** except in migrations or maintenance; it blocks everyone.

## Example: transfer with a safe lock order

- **Lock both rows in id order,** regardless of who sends and who receives, so two opposite transfers cannot deadlock.
- **Check the balance after locking,** not before.
- **Retry the whole transaction** if the database reports a deadlock.

```sql
BEGIN;
SELECT id, balance_cents FROM accounts
WHERE id IN ($1, $2) ORDER BY id FOR UPDATE;
UPDATE accounts SET balance_cents = balance_cents - $3 WHERE id = $1;
UPDATE accounts SET balance_cents = balance_cents + $3 WHERE id = $2;
COMMIT;
```

## Lock waits

- **Set a lock wait limit.** PostgreSQL `lock_timeout` and MySQL `innodb_lock_wait_timeout` make a stuck statement fail instead of waiting forever.
- **Find blockers.** PostgreSQL: `pg_stat_activity` and `pg_locks`. MySQL: `sys.innodb_lock_waits`.
- **Kill the cause, not the victim.** A forgotten open transaction is the usual blocker; fix the code path that left it open.

## Anti-patterns

- Read, then update later with no lock or version check -> atomic `UPDATE` or `FOR UPDATE` or a version column.
- An HTTP call or a slow job inside a transaction -> do it before or after; use an outbox.
- Updating many rows in random order -> sort the keys first.
- No retry on deadlock or serialization failure -> retry the whole transaction a bounded number of times.
- Raising the isolation level globally "to be safe" -> raise it only where needed.
- A transaction left open after an exception -> use the closure API or `try/finally`.
- Using a lock to implement a queue by polling `SELECT` -> `FOR UPDATE SKIP LOCKED`.

## Review checklist

- [ ] Multi-step writes are in a transaction that is as short as possible.
- [ ] No network calls or user waits inside a transaction.
- [ ] The isolation level is intentional and the engine default is known.
- [ ] Read-modify-write uses an atomic update, a row lock, or a version column.
- [ ] Locks are taken in a consistent order; deadlocks and serialization failures are retried.
- [ ] Retried operations are idempotent, backed by a unique constraint.
- [ ] Queue-style consumers use `SKIP LOCKED`.

## Sources

- PostgreSQL documentation, concurrency control: transaction isolation and explicit locking — https://www.postgresql.org/docs/current/mvcc.html
- PostgreSQL documentation, SELECT locking clause — https://www.postgresql.org/docs/current/sql-select.html
- MySQL 8.4 reference, InnoDB locking and transaction model — https://dev.mysql.com/doc/refman/8.4/en/innodb-locking-transaction-model.html
- MySQL 8.4 reference, deadlocks in InnoDB — https://dev.mysql.com/doc/refman/8.4/en/innodb-deadlocks.html
