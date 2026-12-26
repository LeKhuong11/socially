# Database Naming Conventions (MySQL 8.4 and PostgreSQL)

Read this when: naming a table, column, index, constraint, foreign key, or migration file.

The project's existing conventions win. Inspect the current schema first and match it, even if it differs from the defaults below.

## Identifiers

- **Use lowercase `snake_case` for every identifier.** PostgreSQL folds unquoted names to lower case, so mixed case forces quoting everywhere.
- **Never use quoted or reserved words as names.** `user`, `order`, `group`, `table`, and `desc` need quoting or backticks and break tooling. Use `users`, `orders`, `user_groups`.
- **Use ASCII letters, digits, and underscores only.** Start with a letter. Avoid spaces, dashes, and accents.
- **Keep names short enough to be unique after the engine truncates them.** PostgreSQL cuts identifiers at 63 bytes and MySQL at 64 characters; two long names with the same prefix can collide.
- **Do not encode the type or a prefix in the name.** `tbl_users` and `str_name` add noise; the catalog already knows the type.

```sql
-- Good
CREATE TABLE order_items (id BIGINT, order_id BIGINT, unit_price_cents INT);
-- Avoid
CREATE TABLE "OrderItems" ("ID" BIGINT, "orderID" BIGINT, "UnitPrice" INT);
```

## Tables

- **Name tables with plural nouns.** A table holds many rows: `users`, `invoices`, `order_items`.
- **Name join tables after both sides, in a stable order.** `role_user` or `user_roles`; pick one pattern and keep it. If the link has its own meaning, name it for that: `memberships`, `enrollments`.
- **Do not suffix with `_table` or `_data`.** They say nothing.
- **Use a schema or a shared prefix only to group real modules.** For example `billing.invoices` in PostgreSQL, or `billing_invoices` in MySQL where schema equals database.
- **Name staging and temporary tables so they are obvious and short-lived.** `tmp_import_2026_01` is clear; `new_users2` is not.
- **Follow the framework default when one exists.** Laravel and Rails expect plural snake_case tables; Prisma and Drizzle map model names with `@@map` or `pgTable("name")` when they must differ.

## Columns

- **Use singular `snake_case` nouns.** `email`, `first_name`, `total_cents`.
- **Name the primary key `id`.** Use `id` unless the project uses `<table>_id` everywhere; do not mix both.
- **Name foreign keys `<singular_table>_id`.** `user_id` references `users.id`. For a role in the relation, prefix it: `author_id`, `approved_by_id` referencing `users.id`.
- **Name booleans as states or questions.** `is_active`, `has_paid`, `email_verified`. Do not use negatives such as `is_not_deleted`.
- **Name timestamps with a `_at` suffix.** `created_at`, `updated_at`, `deleted_at`, `published_at`. Use a `_on` suffix for date-only values: `due_on`, `born_on`.
- **Put the unit in the name when it is not obvious.** `price_cents`, `timeout_seconds`, `weight_grams`. This removes a whole class of unit bugs.
- **Name counters and totals plainly.** `comments_count`, `total_cents`.
- **Do not repeat the table name.** `users.name`, not `users.user_name`.
- **Avoid generic names such as `data`, `value`, `type`, `status` without context.** Prefer `payload`, `setting_value`, `kind`, `order_status`. `type` is also reserved by some ORMs for single-table inheritance.

```sql
CREATE TABLE posts (
  id           BIGINT PRIMARY KEY,
  author_id    BIGINT NOT NULL,
  title        VARCHAR(200) NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMP NULL,
  created_at   TIMESTAMP NOT NULL
);
```

## Indexes

- **Name indexes by table, columns, and kind.** Pattern: `<table>_<col1>_<col2>_idx` for plain, `<table>_<col>_uniq` for unique. This is close to the PostgreSQL auto-generated form (`<table>_<col>_key` for unique, `<table>_<col>_idx` for index).
- **List columns in index order.** `orders_customer_id_created_at_idx` tells you the leading column at a glance.
- **Name partial and expression indexes for what they do.** `users_email_active_uniq` for a unique index on `email` where active.
- **Shorten when the name would exceed the limit.** Drop the table prefix or abbreviate consistently; keep the suffix.
- **Name every index explicitly in migrations.** Auto-generated names differ between engines and tools, which makes later drops and renames error-prone. MySQL names an unnamed index after its first column. If the project relies on the framework's generated index names (Laravel generates them), follow that instead.

```sql
CREATE INDEX orders_customer_id_created_at_idx ON orders (customer_id, created_at);
CREATE UNIQUE INDEX users_email_uniq ON users (email);
```

## Constraints

- **Name constraints so an error message points at the cause.** The name appears in duplicate-key and foreign-key errors; make it readable.
- **Primary key:** `<table>_pkey` (PostgreSQL default). In MySQL the primary key is always called `PRIMARY` and cannot be renamed.
- **Unique:** `<table>_<cols>_uniq`.
- **Foreign key:** `<table>_<column>_fk`, for example `orders_customer_id_fk`. PostgreSQL's default is `<table>_<column>_fkey`; either is fine if used consistently.
- **Check:** `<table>_<rule>_chk`, for example `orders_total_cents_nonneg_chk`.
- **Exclusion (PostgreSQL):** `<table>_<cols>_excl`.

```sql
ALTER TABLE orders
  ADD CONSTRAINT orders_customer_id_fk
    FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
  ADD CONSTRAINT orders_total_cents_nonneg_chk CHECK (total_cents >= 0);
```

## Enums, views, sequences, functions

- **Name enum types and lookup tables by the concept.** `order_status` (type) or `order_statuses` (lookup table); values in `snake_case` lower case such as `pending`, `shipped`.
- **Name views like tables, with a clear purpose.** `active_users` or `v_active_users` if the project already prefixes views; keep one style.
- **Leave sequences to the engine.** PostgreSQL `<table>_<col>_seq` is created for identity columns; do not rename it by hand.
- **Name functions and procedures with verbs.** `refresh_order_totals()`, `archive_old_events()`.
- **Name triggers `<table>_<event>_trg`.** For example `orders_before_update_trg`.

## Migration files

- **Use the tool's own naming and ordering.** Laravel `2026_01_15_120000_create_orders_table.php`, Prisma timestamp folders, Flyway `V12__add_orders.sql`, Rails `20260115120000_create_orders.rb`. Do not invent a new scheme.
- **Describe the change in a verb-first phrase.** `create_orders_table`, `add_status_to_orders`, `drop_legacy_flags_from_users`, `add_index_orders_customer_id`.
- **One logical change per file, and a name that says which.** If you need "and" in the name, split the migration.
- **Never rename a migration that has run in a shared environment.** The tool tracks it by name or version.
- **Name backfill migrations as data work.** `backfill_orders_total_cents` makes review and rollback decisions obvious.

## Engine differences that affect names

- **Case sensitivity.** PostgreSQL folds unquoted identifiers to lower case. MySQL table names follow the file system on the server (case-sensitive on Linux by default, insensitive on macOS and Windows), so a mixed-case table works on a laptop and fails in production. Lower case everywhere avoids this.
- **Quoting.** PostgreSQL quotes with double quotes; MySQL uses backticks by default. A name that never needs quoting is portable between both.
- **Length limits.** 63 bytes in PostgreSQL, 64 characters in MySQL. Check generated names from ORMs; they are often long.
- **Auto-generated constraint names.** PostgreSQL and MySQL generate different defaults, so a dump from one engine cannot be assumed to match the other. Name them yourself.
- **Index names scope.** In PostgreSQL index names are unique per schema; in MySQL they are unique per table. Using the `<table>_..._idx` pattern is safe in both.

## Renaming safely

- **Treat a rename as a contract change.** Application code, reports, views, and other services may use the old name.
- **Prefer add, copy, switch, drop over in-place rename on busy tables.** Add the new column, write to both, backfill, move reads, then drop the old column in a later deploy. See `references/migrations.md`.
- **Rename indexes and constraints with the table or column.** Otherwise names drift and the pattern stops being useful.
- **Keep the ORM mapping in sync.** Update `@@map`, `$table`, `protected $fillable`, or the equivalent in the same change.

```sql
-- PostgreSQL
ALTER INDEX orders_customer_idx RENAME TO orders_customer_id_idx;
ALTER TABLE orders RENAME CONSTRAINT orders_cust_fk TO orders_customer_id_fk;
-- MySQL 8
ALTER TABLE orders RENAME INDEX orders_customer_idx TO orders_customer_id_idx;
```

## Examples to copy

| Thing | Good | Avoid |
| --- | --- | --- |
| Table | `order_items` | `OrderItem`, `tbl_order_item` |
| Primary key | `id` | `order_item_id` on the table itself, `ID` |
| Foreign key column | `customer_id` | `cust`, `customerId`, `fk_customer` |
| Boolean | `is_active` | `active_flag`, `not_deleted` |
| Timestamp | `shipped_at` | `ship_date_time`, `shipped` |
| Index | `orders_customer_id_idx` | `idx1`, `index_orders_on_customer_id_2` |
| Unique | `users_email_uniq` | `unique_email` |
| Migration | `add_status_to_orders` | `update_orders`, `fix` |

## Anti-patterns

- Mixed case or quoted identifiers -> use lowercase `snake_case` and rename in a migration.
- Reserved words as table or column names -> choose a descriptive plural noun.
- Different names for the same concept across tables (`user_id`, `uid`, `owner`) -> pick one `<singular_table>_id`.
- Booleans named as `flag`, `status1`, or negatives -> name the state: `is_archived`.
- Unnamed constraints and indexes -> name them so errors and later migrations stay readable.
- Table-name prefixes on every column -> drop them; the table already provides context.
- Abbreviations nobody can decode (`cust_addr_ln2`) -> spell them out unless the abbreviation is standard.

## Review checklist

- [ ] All identifiers are lowercase `snake_case`, with no reserved words.
- [ ] Tables are plural nouns; foreign keys are `<singular_table>_id`.
- [ ] Booleans read as states; timestamps end in `_at`; units are in the column name where they matter.
- [ ] Indexes and constraints have explicit, pattern-based names.
- [ ] No identifier exceeds the engine's length limit (63 bytes PostgreSQL, 64 characters MySQL).
- [ ] The migration file name is verb-first and follows the tool's convention.
- [ ] New names match the existing schema, not a personal preference.

## Sources

- PostgreSQL documentation, SQL syntax: identifiers and key words — https://www.postgresql.org/docs/current/sql-syntax-lexical.html
- MySQL 8.4 reference, schema object names — https://dev.mysql.com/doc/refman/8.4/en/identifiers.html
- PostgreSQL documentation, constraints — https://www.postgresql.org/docs/current/ddl-constraints.html
