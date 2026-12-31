# Database

Postgres, Auth and Storage run locally on Docker through the Supabase CLI. Migrations in `supabase/migrations/` are the source of truth. The production project runs on Supabase Pro; every merge to `main` deploys against it (see [AGENTS.md](../AGENTS.md#status)).

## Commands

| Command | What it does |
|---------|--------------|
| `pnpm db:start` | Starts the local stack. The first run downloads images and takes a few minutes. |
| `pnpm db:stop` | Stops the stack. Data is kept. |
| `pnpm db:status` | Shows URLs and keys. |
| `pnpm db:reset` | Rebuilds the database from the migrations plus `supabase/seed.sql`. It wipes all local data, including users you created by hand. |
| `pnpm supabase migration up --local` | Applies only the new migrations to the local database, without wiping data. Use it instead of `pnpm db:reset` when you have local data to keep. |
| `pnpm db:test` | Runs the pgTAP tests in `supabase/tests/database/`. The stack must be running. |
| `pnpm db:migration <name>` | Creates an empty, timestamped migration. |

Studio (database browser) runs at http://127.0.0.1:54323. Emails sent by Auth and by the app (SMTP port 54325, see the README) are caught at http://127.0.0.1:54324.

## Daily workflow

1. `pnpm db:start`
2. `pnpm db:migration create_products`, then write the SQL in the new file.
3. `pnpm db:reset` to apply it from scratch.
4. Run the app against it, then open the PR.

## Seeded users

`supabase/seed.sql` creates these users on every `pnpm db:reset`. They share the password `lionel123` and log in with email and password. They are fake, local-only data: never reuse them or the password anywhere else.

The password is public, so never seed a deployed project with them; if one was seeded (for example the demo with `--include-seed`), delete them: `delete from auth.users where email like '%@example.com';`.

| Email | Role or status |
|-------|----------------|
| `admin@example.com` | Admin (no `clients` row) |
| `pendiente1@example.com` to `pendiente3@example.com` | Client, pending (registered 2 hours, 1 day and 3 days ago) |
| `aprobado1@example.com` to `aprobado3@example.com` | Client, approved |
| `bloqueado1@example.com` | Client, blocked |

## Migration rules

1. Never edit a migration that is already on `main`; write a new one.
2. Create migrations with `pnpm db:migration <name>`, never by hand: the timestamp sets the order. Names are an English snake_case verb phrase, such as `create_products`.
3. Write the SQL by hand. Studio is for exploring, never for schema changes.
4. Every new table enables RLS (row level security, which restricts which rows each user can read) in the same migration. Without a policy, RLS denies everything, and prices are private. A test fails if a table in `public` has RLS disabled, or if a view or materialized view in `public` bypasses it (views need `security_invoker = true`).
   `anon` and `authenticated` keep only the table privileges the app uses: default privileges and a migration revoke `TRUNCATE`, `REFERENCES` and `TRIGGER`, which RLS does not cover, and a test fails if a table grants them. As defense in depth beyond RLS, `anon` holds no `INSERT`, `UPDATE` or `DELETE` on any table (new tables included), `admins` and `audit_log` grant nothing to either role, `authenticated` only reads `clients`, `orders` and `order_items` (functions write them), and only selects and updates `site_settings`. A write the role lacks fails with `42501` instead of being filtered to nothing by RLS.
5. If `main` got a newer migration while your branch was open, give yours a new timestamp so it runs last: `git mv supabase/migrations/<old>_<name>.sql supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql` with the current UTC time, then `pnpm db:reset`. This rename is the only manual change allowed by rule 2. A cloud push rejects migrations older than the latest one applied.
6. A PR that adds a migration must be tested locally: `pnpm db:reset` passes and the app runs against it. The migration is applied to production (`pnpm supabase db push --linked`) after the approval and a green CI, right before the PR merges, and the PR says so at the top.
7. `seed.sql` holds dev data only.
8. A schema change ships in the same PR as the code that uses it.
9. A change to RLS, a policy, a trigger or a constraint ships with its pgTAP test in the same PR.

## Resilience rules

Mandatory: production runs real code and data, and every merge to `main` deploys.

- Every migration is backward compatible with the code that is already deployed.
- A rename or type change uses expand/contract: add the new column, write to both and backfill, read the new one, drop the old one in a later deploy.
- A new `NOT NULL` column is added as nullable or with a default, then backfilled, then constrained.
- Never drop something in the same deploy where the code stops using it.
- Destructive operations are called out in the PR body.

Realistic guarantee: errors are caught before production, and they never break the running app or lose data. Migrations are validated by `pnpm db:reset` locally (rule 6), and CI rebuilds the database from scratch on every PR; a failing migration or seed turns the PR red.

## Tests

[pgTAP](https://pgtap.org/) tests live in `supabase/tests/database/`, one `*.test.sql` file per area (RLS, catalog access, catalog admin, catalog rules, product visibility, product display name, sold out, discount percent, site settings, product relevance, product search, search match rank, price to pay, cart items, `send_order`, clients and orders access, clients and orders rules, `register_client`, `set_client_status`, client minimum order, `get_client_email`, `can_recover_password`, Ventas 32 sync, sale expiry, audit, table privileges). The tests are the source of truth for what is covered. Run them with `pnpm db:test` while the stack is running; CI runs them on every PR, on a clean database. Local data that did not come from the seed makes the tests that depend on it fail: run `pnpm db:reset` first.

- Each file runs inside `begin; ... rollback;`, so it leaves no data behind and runs against the seed. A test counts and compares only the rows it creates, and uses ids, emails and `tax_id`s that the seed does not.
- To act as a role, switch to it and set the JWT claims that `auth.uid()` reads:

  ```sql
  set local role authenticated;
  select set_config('request.jwt.claims', '{"sub":"<user uuid>","role":"authenticated"}', true);
  ```

- Data the test needs to see but the role cannot create is inserted before the `set local role`.
- Tests assert outcomes (rows visible, errors raised), not how the schema is built.
- `supabase test db` pulls the `public.ecr.aws/supabase/pg_prove` image the first time it runs.

## Data model

### Catalog

The catalog is public; prices are not. RLS filters rows, not columns, so prices live in their own table.

```mermaid
erDiagram
  categories ||--o{ categories : "parent of"
  categories ||--o{ products : contains
  products ||--o{ variants : has
  products ||--o{ product_images : "has up to 30"
  products ||--o| product_prices : "priced by"
  products ||--o| product_reviews : "marked for review"

  categories {
    uuid id PK
    uuid parent_id FK "null at top level"
    text slug UK
    text name
    int position
    text icon "top level only"
    text accent "top level only"
  }
  products {
    uuid id PK
    text code
    text code_lower UK "generated, lower(code)"
    text name "Ventas 32 DESC"
    text display_name "optional, the admin's"
    text description "optional"
    uuid category_id FK "the admin's; null until it has one"
    text rubro_code "Ventas 32, optional, read-only"
    text rubro_name "Ventas 32, optional, read-only"
    text subrubro_code "Ventas 32, optional, read-only"
    text subrubro_name "Ventas 32, optional, read-only"
    int min_quantity
    int step
    bool is_listed "Ventas 32: ACTIVO and EN_LISTA"
    bool is_active "generated, see Rules"
    bool is_sold_out
    date new_until "optional"
  }
  variants {
    uuid id PK
    uuid product_id FK
    text name
    bool is_sold_out
    int position
  }
  product_images {
    uuid id PK
    uuid product_id FK
    text path UK
    smallint position "1 to 30"
  }
  product_prices {
    uuid product_id PK, FK
    numeric price
    numeric sale_price "optional"
    date sale_until "optional"
  }
  product_reviews {
    uuid product_id PK, FK
    text previous_name
  }
  audit_log {
    bigint id PK
    text table_name
    text row_id
    text action
    jsonb old_data
    jsonb new_data
    uuid changed_by
    timestamptz changed_at
  }
```

Every table except `audit_log` also has `created_at`, `updated_at`, `created_by` and `updated_by`. Triggers fill them; `created_by` and `updated_by` reference `auth.users`. Scripts that write data, such as an import, run as their own user, not with the service key, so these columns show who made each change. The Ventas 32 sync is the exception: it runs with the service key, so `updated_by` and the audit `changed_by` are null and each run is identified by its `ventas32_syncs` row.

| Table | What it is | Rules |
|-------|------------|-------|
| `categories` | Catalog navigation. | At most two levels: a subcategory's parent is a top-level category. A category lists its own products and those of its subcategories; a subcategory lists only its own, at `/categorias/<slug>` like any category. `slug` is used in URLs. `icon` and `accent` are keys of the closed lists in `src/catalog/categoryStyle.ts` (check constraints), chosen by the admin for top-level categories; subcategories keep the defaults (`tag`, `sky`) and nothing reads them. Every product surface shows the product's top-level category; the subcategory's name appears only on the product page. |
| `products` | What the distributor sells. | `code` is text and unique ignoring case; Ventas 32, the photos and the distributor's own system share it. `name` is the Ventas 32 name (`DESC`); `display_name` is an optional name the admin writes, and `public.shown_name(products)` (display name, else name) is what the site shows: the app selects `name:shown_name` and orders by `shown_name`. Neither is blank. A product is "for review" when it has a `product_reviews` row (see below). `code_lower` is generated from `code`, and product URLs look products up by it with an exact match. `min_quantity` and `step` are greater than 0, and `min_quantity` is a multiple of `step` (so at least one step). A category with products or subcategories cannot be deleted. `is_listed` is the visibility in Ventas 32 (`ACTIVO` and `EN_LISTA`), written by the sync (a product missing from the file is unlisted, never deleted). `is_active` is generated: `is_listed` and `category_id is not null`, so a product shows on the site only when it is listed and in a category. Policies and functions keep reading `is_active`. `category_id` is the admin's: nothing derives it and the sync never writes it. It can be a top-level category or a subcategory. `rubro_code`, `rubro_name`, `subrubro_code` and `subrubro_name` are the Ventas 32 classification of the product: plain text written by the sync and shown read-only in the panel. They have no tables and no foreign keys, so the sync writes them with the rest of the product. |
| `variants` | A model or color of a product. | Same price and code as its product. `name` is unique within the product. |
| `product_images` | Product photos in Storage. | Up to 30 per product, one per `position`. A product without photos shows a placeholder. |
| `product_prices` | The private price, one row per product. | `price` is without IVA, as in the distributor's own system, and greater than 0. `sale_price` is optional and lower than `price`; `sale_until` is the optional last day of the offer, an Argentine calendar day (null: it never ends). A product may have no price yet. |
| `product_reviews` | A product Ventas 32 renamed, for the admin to look at. | One row per product with the `previous_name` it had: when Ventas 32 changes the name the sync copies the old one there, because the distributor reuses codes, and the admin deletes the row once it checked the photos and the name. It is a table, not a column of `products`, because RLS filters rows and not columns: only the admin reads it (anon and clients get nothing), and `authenticated` may only read and delete. The sync writes it through a security definer function. A blank name is rejected. |
| `ventas32_syncs` | One row per upload of the Ventas 32 files (see Ventas 32 sync). | `ok` is true exactly when `error` is null. It keeps the counts of the products (`products_created`, `products_updated`, `products_renamed`, `products_unlisted`, `product_duplicates`, `product_invalid_rows`) and of the prices (`updated`, `unchanged`, `zero_prices`, `duplicates`, `invalid_rows`), and the `unknown_codes`: prices of codes that are not in the article file. Rows older than 30 days are deleted on insert. |
| `ventas32_alert_state` | When the stale-sync alert email last went out (see Ventas 32 sync). | A single row (`id` is always true). No policies and no grants for `anon` or `authenticated`: only the alert route writes it, as `service_role`. |
| `audit_log` | History of price changes. | A trigger on `product_prices` writes a row on every insert and delete, and on updates that really change a value. |

Derived rules, computed when reading, never stored:

- **On sale:** the product has a `sale_price` and its offer has not ended: `sale_until` is null or today or later, counting today in Argentine time. The site shows the regular price and the sale price. Nothing runs when an offer ends; it just stops counting. The trigger `product_prices_clear_sale_until` clears `sale_until` whenever `sale_price` becomes null (the admin removes the offer, or the Ventas 32 sync drops it), and `save_product` clears an end that is already past when the admin sets a new sale price without a new end, so a renewed offer does not start expired (the Ventas 32 sync rescaling an ended offer keeps its date). `public.active_sale_price(product_prices)` is that rule, a computed field of `product_prices` (PostgREST selects `product_prices(price, active_sale_price)`): the sale price while the offer is active, else null. It is the one place that knows an offer expires, and the percentage, relevance, price to pay, the cart and `send_order` all read it, so an expired sale price is never shown or charged. It is `security invoker`, so it reveals nothing to anyone who cannot read prices.
- **Discount percentage:** `floor((1 - sale_price / price) * 100)`, always rounded down (19.6% gives 19). It is public: `public.discount_percent(products)` is a computed field, so PostgREST selects, filters and orders by `discount_percent` like a column of `products`. It is null unless the product is active and its offer is active (see On sale), and also under 1% (it would show "-0%"). Callable by anon and authenticated. It is `security definer` and exposes the percentage only, never the amounts. The app does not recompute it.
- **New:** `new_until` is today or later, counting today in Argentine time (the server runs in UTC). The admin marks a product as new and gets 30 days by default.
- **Relevance:** `public.relevance(products)` is a computed field for the "Más relevantes" order, the default in the catalog and category listings: 0 on sale, 1 new, 2 the rest, with the same rules as the badges (on sale wins over new), plus 3 when `sold_out(products)` is true (see Sold out), so sold-out products come after every available one in the same order. The listings order by it, then newest first. The listings also filter by `discount_percent` (offers only) and `new_until` (news only), and `countListing` (a server action, which validates its input) counts the same query for the filter sheet. Tests that mock the client in `src/catalog/listing.test.ts` cover how the filters compose. Callable by anon and authenticated; it reads only what anon already can.
- **Search:** `public.search_text(products)` is a computed field for the catalog search (`?q=`): the display name, the name and the code, in lowercase and without accents. `src/catalog/search.ts` normalizes the search the same way, keeps only letters, digits and dashes (so no LIKE or PostgREST wildcard reaches the database) and the listing requires every word to appear somewhere in it (`ilike`). Callable by anon and authenticated; it reads only what anon already can. The two sides strip accents differently: the database only translates `áéíóúü` and `ñ`, while the app removes every combining mark (`ç`, `à`, `ê`…). With the current catalog nothing changes; a product named with another accent would not match a search without it, until the function uses `unaccent`.
- **Search order:** `public.match_rank(products)` is a computed field that ranks how well a product matches the search, word by word like the filter: 0 a single word that is the code (leading zeros aside), 1 every word starts a word of the shown name and the name starts with the first, 2 every word starts a word of the name, 3 the rest (a word inside a word, or part of the code); 0 for every product without a search (an empty `request.headers` counts as none). The "Más relevantes" order and the search panel's suggestions order by it first when there is a search, then by relevance; the other orders ignore it. A computed field takes only the row, so the app sends the normalized words, joined by spaces, in the `x-catalog-search` request header, and the function reads it from `request.headers`. It strips the header to letters, digits, dashes and spaces itself, since anyone can call PostgREST with any header. `public.search_normalize(text)` is the lowercase-without-accents step that `search_text` and `match_rank` share. Callable by anon and authenticated; it reads only what anon already can.
- **Price to pay:** `public.price_to_pay(products)` is a computed field for the "Menor precio" and "Mayor precio" orders: the active sale price if there is one, else the price. It is `security invoker`, so it reads `product_prices` under the caller's RLS: for anyone who cannot read prices it is null for every product and the order reveals nothing. Only `authenticated` can call it, and the app offers and accepts the orders only for approved clients and the admin (the server decides from the viewer, never from the URL).
- **Sold out:** a product with variants is sold out when all its variants are. A product without variants uses its own `is_sold_out`. `public.sold_out(products)` is that rule as a computed field (selected and filtered like a column; `security invoker`, callable by anon and authenticated), and `relevance` uses it. `public.set_sold_out(p_code, p_sold_out)` marks one product by code and sets the same value on its variants in one statement, so the flag and the variants never disagree; it returns whether the product was changed. Only `authenticated` can call it and only the admin's policies let it write, so for anyone else it changes nothing and returns false. Deleting a product's last variant copies that variant's state onto the product's own flag (trigger `keep_sold_out_on_last_variant_delete`), so the product does not go back on sale or off it.
- `public.set_variant_order(product_id, variant_ids)` puts the variants of a product in the given order, 1 to n (`variants.position`), and raises `23514` unless the list is exactly the product's variants. Same grants as `set_product_image_order`.
- `public.set_category_order(parent_id, category_ids)` does the same for one level of `categories.position`: the top level when `parent_id` is null, else the subcategories of that parent. Same grants.
- `public.save_product(code, display_name, description, min_quantity, step, new_until, category_id, sold_out, set_sale_price, sale_price, set_sale_until, sale_until)` saves the admin's product form in one transaction: the fields the admin owns, the sold-out state through `set_sold_out` (a null `sold_out` leaves it alone) and, when `set_sale_price` is true, the sale price (null clears it, and the end of the offer with it) and, when `set_sale_until` is true, the end of the offer (null clears it); the last two parameters, `set_sale_until` and `sale_until`, have defaults, so a caller that does not send them leaves the end alone. If any write fails (`23514` for a bad sale price or a minimum that is not a multiple of the step, `23503` for a missing category), none of them is kept. It returns whether the product exists for the caller; for a non-admin it changes nothing and returns false. `security invoker`, so the column grants still refuse the Ventas 32 columns. Same grants as `set_sold_out`.

Access:

- Anyone can read `categories` and the active rows of `products`, plus the `variants` and `product_images` of active products. The admin's session also reads the products that are not active, and the public pages run with it when the admin browses the site, so every public query on `products` filters `is_active` itself (`src/catalog/publicQueries.test.ts` fails if one does not).
- `product_prices` is readable by approved clients (for active products) and the admin. The discount percentage of products on sale is readable by everyone through the `discount_percent` computed field. `audit_log` is readable by no one yet.
- The admin writes the catalog, and only the columns the panel owns. The database enforces it, not only the screens, because Ventas 32 rewrites the rest on every upload:
  - `products`: nobody inserts or deletes through the API, and `authenticated` may update only `display_name`, `description`, `min_quantity`, `step`, `is_sold_out`, `new_until` and `category_id`; the admin's policies let that update through and let the admin read the products that are not active. The code, the name, the rubro and subrubro (code and name of each) and `is_listed` are Ventas 32's (the sync writes them through a `security definer` function and never touches `category_id`).
  - `product_prices`: `authenticated` may update only `sale_price` and `sale_until`, and only the admin's policy lets it through. The list price is Ventas 32's.
  - `categories`, `variants` and `product_images`: the admin has full control. A category and a variant name cannot be blank.
  - Because the admin session reads products that are not active, the public queries (`src/catalog`) filter `is_active = true` themselves; RLS alone is no longer enough for them.
- `ventas32_syncs` is readable by the admin only; nobody writes it through the API (no write policy and no grants). `ventas32_alert_state` has RLS on, no policies and no grants for `anon` or `authenticated`.
- Ventas 32 sync: `public.apply_ventas32_sync(products, prices, product_duplicates, product_invalid_rows, duplicates, invalid_rows)` applies the articles and then the list prices in one transaction, so a price never arrives before its product. `products` is a json array of `{code, name, rubro_code, rubro_name, subrubro_code, subrubro_name, is_listed}` and `prices` one of `{code, price}`, codes already normalized by the server; the counts are what the server found while reading. Products match by code ignoring case. A new product is created without category, with minimum and step 1. An existing one only gets the Ventas 32 fields (name, rubro and subrubro, `is_listed`), and only when something changed, so `updated_at` stays meaningful. When the name changes, the old one goes to `product_reviews` (the first previous name is kept if the product is already marked). A product that is no longer in the file becomes unlisted. Ventas 32 never deletes articles, so if the run would unlist more than 20 products and more than 5% of the listed ones, the function raises (SQLSTATE `V3201`, "Refusing to unlist N products that the file drops or marks as not listed") and nothing is applied. Prices: a missing `product_prices` row is created, a row is written only when its price really changes and a price of 0 or less is skipped. A product on sale keeps its discount percentage (its `sale_until` is not touched): the new sale price is `round(price × old sale / old price)` in whole pesos, and it is dropped when it is 0 or not under the new price. It records an ok `ventas32_syncs` row and returns the counts. `public.record_ventas32_failure(error)` records a failed attempt. Both are `security definer` and executable by `service_role` only.
- Photos live in the public `product-images` bucket as `{code}/{uuid}.jpg`: a new path on every upload, so a cached image is never stale. The bucket takes only JPEG files of at most 1 MiB, and only the admin uploads, lists and deletes in it (policies on `storage.objects`); the browser resizes the photo before sending it.
- `product_images` has a unique `position` per product, deferrable so one statement can swap positions. `public.set_product_image_order(product_id, image_ids)` puts the photos in the given order, 1 to n, and raises `23514` unless the list is exactly the product's photos. It is `security invoker` and executable by `authenticated` only, so only the admin's policy lets it change anything. The app now saves with `public.save_product_images(product_id, ids, paths, removed)`, which adds, deletes and orders in one transaction under the same rules; `set_product_image_order` stays only for the version already deployed.

### Clients and orders

Each client sees only their own data. The cart is what an approved client is putting together; it keeps no prices. An order is a document: each line keeps a copy of what was ordered, so editing or deleting a product never changes a sent order.

```mermaid
erDiagram
  clients ||--o{ cart_items : "puts together"
  products ||--o{ cart_items : in
  variants |o--o{ cart_items : in
  clients ||--o{ orders : places
  orders ||--|{ order_items : contains
  products |o--o{ order_items : "copied into"
  variants |o--o{ order_items : "copied into"

  clients {
    uuid id PK, FK "auth.users"
    text business_name "razón social"
    text store_name "nombre del comercio"
    text contact_name
    text phone
    text tax_id UK "CUIT, 11 digits"
    text address
    text city
    text postal_code "4 digits or CPA"
    text status "pending, approved, blocked"
    timestamptz approved_at "first approval, optional"
    boolean minimum_required "must reach the minimum order, default false"
  }
  admins {
    uuid user_id PK, FK "auth.users"
  }
  cart_items {
    uuid id PK
    uuid client_id FK
    uuid product_id FK
    uuid variant_id FK "optional"
    int quantity
  }
  orders {
    uuid id PK
    uuid client_id FK
    text note "optional"
  }
  order_items {
    uuid id PK
    uuid order_id FK
    uuid product_id FK "null once deleted"
    uuid variant_id FK "optional"
    text product_code
    text product_name
    text variant_name "optional"
    int quantity
    numeric unit_price
  }
```

`clients`, `cart_items`, `orders` and `order_items` also have the audit columns. The email lives in `auth.users`.

| Table | What it is | Rules |
|-------|------------|-------|
| `clients` | A registered business, with the same `id` as its user. | Every field is required and not blank. `business_name` is the legal name (razón social) and `store_name` the trade name. `postal_code` is the old 4-digit code or the 8-character CPA, uppercase; the distributor uses it to know the zone. `tax_id` holds the 11 digits of the CUIT, whose check digit the form validates, and is unique: one account per business, so a blocked client cannot register again with another email. `status` starts as `pending`; only `approved` clients see prices. `minimum_required` says whether the client must reach the minimum order to send one; it is false by default for new clients (those that existed when it was added kept the minimum on), and the admin turns it on or off per client. `approved_at` is null until the client first becomes `approved` (including unblocking one that was never approved) and never changes afterwards. A client with orders cannot be deleted, not even through its auth user, so it is blocked instead; a client without orders can be deleted. |
| `admins` | Users who run the site. | Readable by no one through the API; policies ask `is_admin()`. The admin is added by hand in each environment, because their user id differs in each database. |
| `cart_items` | One line of a client's cart. | One line per client, product and variant (`unique nulls not distinct`). No price: the cart shows the current one, the active sale price if there is one. The trigger `check_cart_item` runs on every insert and update: the product is active (an inactive one raises `P0002`), a product with variants takes one of its own and one without takes none, and `quantity` is `min_quantity` plus whole `step`s (`23514`). A sold-out product or variant cannot be added, but a line already in the cart can still change. Deleting the client, product or variant deletes the line. A line whose product was deactivated is left out of the cart page and the header badge (RLS hides the product) until it comes back. |
| `orders` | An order a client sent. | `id` is a random uuid, never a sequence: a client must not infer how many orders the distributor gets. No status and no stored totals; the distributor handles orders outside the system. A client with orders cannot be deleted. `note` is the client's optional "Aclaraciones" from the cart (for example "si no hay azul, mandar rojo"): null or 1 to 500 characters, trimmed, never blank (the check `orders_note_check` enforces it, non-breaking spaces included). It is saved by `send_order` and read-only afterwards; the email, the order's page and the order note show it. Orders sent before the column existed keep it null. |
| `order_items` | One line of an order. | Keeps a copy of the code, name, variant and `unit_price` at the time of the order; the email, the page and the order note use the copy, never the current product. `quantity` and `unit_price` are greater than 0; `unit_price` is without IVA and is the sale price if the product was on sale. Deleting a product or variant leaves the line with a null reference. |

Derived rules, computed when reading, never stored:

- **Order total:** the net total is the sum of `quantity × unit_price`. IVA is 21% of the net total, rounded once, and the total adds both. The cart computes its total the same way with the current prices (`src/orders/totals.ts`).
- **Minimum order:** it applies only to the clients with `minimum_required`, off by default for new clients. For them the cart compares its net total with the minimum order of the site settings (`missingForMinimum` in `src/orders/totals.ts`), says what is missing and does not offer to send below it; for the rest it shows no minimum (the viewer carries `minimumRequired`). `send_order` is what enforces it.

Access:

- A client reads their own `clients` row and their own orders and lines. The admin reads everything.
- Nobody writes to `clients` through the API: it has no insert or update policy. There are two writes. `public.register_client(p_user_id, ...)` is executable by `service_role` only and called by the server (see Sign-up). It inserts the row with the given id; status is not a parameter and starts as `pending`. Constraint errors (`23502`, `23505`, `23514`) propagate to the server, which maps them to one generic message. A user can exist without a client: admins, and registrations abandoned before the data step.
- `public.set_client_status(p_client_id, p_status)` changes the status. It is `security definer` and executable by `authenticated` only, and it raises `42501` unless `is_admin()`. It sets `approved_at` on the first transition to `approved` and leaves it alone afterwards, and returns `true` only when the call was that first approval (also when it comes through unblocking a client that was never approved), so the caller sends the approval email once. It locks the row while it decides. An invalid status fails the check constraint (`23514`) and an unknown client raises `P0002`.
- `public.set_client_minimum_required(p_client_id, p_required)` turns `minimum_required` on or off. Same shape as `set_client_status`: `security definer`, executable by `authenticated` only, raises `42501` unless `is_admin()` and `P0002` for an unknown client. A client cannot write the flag.
- `public.can_recover_password(p_email)` says whether an email belongs to an admin or to a client that is not blocked (see Password recovery). `security definer`, executable by `service_role` only. It lowercases both sides, because Auth stores emails in lowercase.
- `public.get_client_email(p_client_id)` returns the client's email, which lives in `auth.users` and is not readable through the API. Same shape as `set_client_status`: `security definer`, executable by `authenticated` only, raises `42501` unless `is_admin()` and `P0002` for an unknown client.
- Only an approved client has a cart, and only their own: one policy for all commands, `client_id = auth.uid()` and `is_approved_client()`. Nobody else reads or writes carts, the admin included. The server actions in `src/orders/actions.ts` check the approved client again before writing.
- `public.add_to_cart(p_code, p_variant, p_quantity)` adds to the caller's cart by product code (any case) and variant name, null for none. Adding the same line again sums the quantities in one statement. It is `security invoker`, executable by `authenticated` only, so RLS and `check_cart_item` apply as for any write; an unknown code raises `P0002`.
- `public.add_to_cart_lines(p_code, p_lines)` adds several lines of one product in one call: `p_lines` is a json array of `{variant, quantity}`, each added through `add_to_cart`. One line failing raises and adds none. Same security mode and grants as `add_to_cart`.
- `public.send_order(p_note text default null)` sends the caller's cart as an order and returns its id; nobody writes `orders` or `order_items` through the API. In one transaction it locks the caller's lines, copies them into `order_items` with the product's code, shown name, variant and price to pay (so a client never sends a price), and deletes them from the cart. Lines the cart page hides (inactive product or no price) are neither sent nor deleted. A sold-out line raises `23514` and nothing changes; no line to send raises `P0002`. For a client with `minimum_required`, a net total of the lines to send (quantity times price to pay) below `site_settings.min_order_net` raises `V3202` ("Below the minimum order") and nothing changes. `p_note` is the optional note of the order: trimmed of whitespace (non-breaking spaces too), a blank one is saved as null, and one over 500 characters (counted after the trim) raises `V3203` ("The note is too long") and nothing changes. It is refused, not cut, so the distributor never reads half an instruction; the cart's field stops at 500 characters (`maxLength`) so a client rarely meets the refusal, and `sendOrder` maps `V3203` to a Spanish message. The old argumentless function is dropped, never left beside the new one: two overloads would make PostgREST's `rpc("send_order")` ambiguous; with the default, the old call still resolves and sends no note. `security definer`, executable by `authenticated` only, raises `42501` unless `is_approved_client()`. The server action `sendOrder` (`src/orders/actions.ts`) maps `V3202` to the "does not reach the minimum" message, then emails the order to `ORDER_EMAIL_TO` and a copy to the client. Calling the function directly skips the email, so the distributor never sees that order.
- The orders panel reads `orders` with its client and its lines' quantities and prices (`getOrderList`, `src/orders/sentOrders.ts`), newest first unless the admin sorts by date or total, 20 per page on the client's list (the admin's table shows 5 by default and picks 5 to 100). It is one query for both lists: RLS gives a client their own orders ("Mis pedidos", `/pedidos`) and the admin every order (`/admin/pedidos`), so the page decides which list it is from who is signed in. The admin's search by client is an `or` of `ilike` on the client's trade and legal name, through an inner join, with the search kept to letters, digits, spaces and dashes so it cannot change the filter. The total of each order is computed from its copied lines, like the order's page. The admin's sort by total uses `public.net_total(orders)`, a computed field with the sum of `quantity × unit_price` of the order's lines (without IVA, which is flat, so it sorts the same); `security invoker`, so RLS on `order_items` applies, executable by `authenticated` only.

### Site settings

The contact details and the minimum order, editable by the admin. `site_settings` has exactly one row: `id` is a boolean that can only be `true` and is the primary key, so a second row cannot exist. The migration creates the row; nobody inserts or deletes it. Its email and phone are placeholders (`pedidos@example.com`, `11 5555 0000`) so the repository holds no personal contact details: the admin sets the real ones in `/admin/configuracion`, since the site shows it as the contact address, orders use it and the Ventas 32 stale alert is sent to it.

| Column | Rules |
|--------|-------|
| `email` | Required, with an `a@b.c` shape. It is the address clients see to write to the distributor (footer, notices and the order note). |
| `phone` | Required, 1 to 30 characters once trimmed, free format. It is printed on the order note next to the email. Like the email it is a placeholder (`11 5555 0000`) until the admin sets the real one. |
| `min_order_net` | Greater than 0, without IVA, compared with the order's net total. |
| `instagram` | Optional. Only the username (letters, numbers, dots and underscores, up to 30), with no URL and no @: the app builds `https://www.instagram.com/<username>/`. The footer hides the link when it is null. |

It also has the audit columns. Anyone can read it (anon included, because the footer shows it to everyone); only `is_admin()` can update it. Address and WhatsApp are not stored until the client confirms them.

The app reads it with `getSiteSettings` (`src/settings/siteSettings.ts`): the anonymous client inside `"use cache"`, tagged `site-settings`, after `io()` so the build does not need the database. The admin edits it at `/admin/configuracion`; the server action checks the admin, validates with the same rules as the table and calls `updateTag("site-settings")`, so the next request reads the new values. Server components use `ContactLink` for the email (it is async, so it must sit inside a `Suspense` boundary; if the read fails it shows a generic text instead of the address, and the footer shows no contact); the client forms receive it as a prop.

### Sign-up

Nothing the user controls is stored before the email is proven. `/ingresar` asks only for the email and a server action calls `signUp` with a random password (never shown) and no metadata. For an unconfirmed email `signUp` sends a new link and the previous one stops working; for a confirmed one it returns `user_already_exists` and sends nothing. Both show the same "check your email" screen, which also points existing users to login or to password recovery (`/recuperar`), so the form does not tell which emails are registered. Any other failure shows one generic message. The public Auth API still answers `user_already_exists` to anyone who calls it directly. Confirmation is required; the Spanish template is `supabase/templates/confirmation.html`. Its link opens `/auth/confirm`, where the user fills in the business data and chooses a password. Submitting the form is what uses the token, because mail scanners open links and would use it up if opening were enough.

The server action runs in this order:

1. Validate the input. Bad input never uses up the token.
2. Create the admin client (secret key) and the session client (publishable key, `src/auth/sessionClient.ts`), then `verifyOtp`. A missing secret key fails here, before the token is used. `verifyOtp` signs the user in, but that session does not last (step 5). A `verifyOtp` failure shows the expired-link message.
3. Guard: if the user already has a `clients` or `admins` row, or the check fails, drop this browser's session (`signOut({ scope: "local" })`, so their other sessions stay) and stop with the generic message. Nothing is changed or deleted, because only users this flow created may be deleted.
4. `register_client(...)` with the secret key.
5. `auth.admin.updateUserById` sets the password. Auth deletes every session of the user when the password changes, including the one from `verifyOtp`, so nobody keeps a session from before. That covers whoever signed up with this email first and signed in with their own password.
6. `signInWithPassword` with the new password gives the user a fresh session in the cookies, so a completed registration lands logged in. If it fails the registration stays and the user logs in by hand.
7. After the response (`after()`, so a slow mail server never delays the user), the admin is emailed to `ORDER_EMAIL_TO` with the store details and a link to `/admin/clientes/<id>` (`src/email/newClientEmail.ts`). This is the only moment a client becomes pending, so it fires once per client: an unconfirmed sign-up sends nothing, and step 3 refuses a user that already has a client. A failed email is logged and the registration stands.
8. On any failure in 4 and 5, the local session is dropped first (no cookie may outlive the user), then `auth.admin.deleteUser` removes the user (the client row goes with it by cascade) and one generic message is shown, with no hint about CUITs. The user starts again from `/ingresar`.

Known gap: if the guard check in step 3 fails after `verifyOtp`, or `deleteUser` fails in step 8, the user stays confirmed with no client. A new `signUp` then answers `user_already_exists` and sends nothing, so `/ingresar` shows the "check your email" screen but no email arrives. A failed guard does not delete the user on purpose: it means we cannot tell whether they are an existing client or an admin. Fix by hand: delete the user in the Supabase dashboard (Authentication > Users). The failure message shows the distributor's email, so the user can ask for it.

Why:

- `register_client` is `service_role` only. `signUp` is public and the publishable key ships to the browser, so anyone could confirm their own email and call it through the API: an error with the CUIT versus success would tell which CUITs are registered, and it could claim a real business's CUIT.
- The user is deleted on failure (steps 4 and 5) because someone can sign up with another person's email and their own password. If the victim's confirmation failed halfway, that password would survive on a confirmed account. Deleting also frees the user from a spent link.

Setup:

- `SUPABASE_SECRET_KEY` is a server-only secret (never `NEXT_PUBLIC_`). Locally `pnpm db:status` prints it and the example env file has the local value. Each hosted project needs it set in its host (Vercel; the Netlify demo), next to `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- `content_path` only works locally. On each hosted Supabase project (demo and production), paste the subject and the HTML of the template in the dashboard (Authentication > Email Templates > Confirm sign up). Do not use `supabase config push`: it can overwrite the hosted auth config (for example `site_url`).
- Set Site URL and Redirect URLs on each hosted project before the first sign-up. The link in the email is built from the Site URL.
- Set Email OTP Expiration to 86400 seconds in the Email provider settings of each hosted project, matching `otp_expiry` in `supabase/config.toml`. Email links last 24 hours because a shop may open the sign-up email the next day. Supabase has one expiry for every email link, so the password recovery link lasts 24 hours too.
- The logo in the email is served from the site (`/email/logo.png`), so the hosted `site_url` must be the public domain for the image to load.
- The form is a CUIT oracle at the cost of one fresh confirmed email per probe, since a duplicate CUIT fails after the email is confirmed. The captcha (see Captcha) and Auth's email rate limit make probing expensive. The production project sends Auth emails through custom SMTP (Resend) and keeps the default limit of 30 emails per hour: the limit is project-wide, so a lower one would slow real clients as much as a prober, and the launch-day sign-ups most of all. Squatted CUITs are caught by admin approval, because every client starts `pending`.
- `minimum_password_length` in `supabase/config.toml` and `PASSWORD_MIN_LENGTH` in `src/app/(site)/auth/confirm/registration.ts` must match.

### Password recovery

`/ingresar` and the admin login link to `/recuperar`, which asks for the email. The server action answers the same neutral message for every valid address, whether or not it is registered, eligible or the send fails, so the screen does not tell which emails exist. Eligibility and sending both run in `after()`, so every address takes the same time to answer:

1. `can_recover_password(email)` with the secret key. Users without a `clients` or `admins` row (sign-ups never completed) and blocked clients get no email.
2. `resetPasswordForEmail` with the anon client. Errors, including Auth rate limits (which only happen for real users), are logged with code and status, never the email, and never shown.

The email uses the recovery template, `supabase/templates/recovery.html`. Its link opens `/auth/restablecer?token_hash=...`, built from the Site URL, so no redirect URL needs to be allowed. As in sign-up, submitting the form is what uses the token, because mail scanners open links. The server action runs in this order:

1. Validate the password (`PASSWORD_MIN_LENGTH`, shared with sign-up). A bad password never uses up the token.
2. `verifyOtp` with `type: "recovery"` through the session client. A failure shows the expired-link screen, which links to `/recuperar`.
3. `updateUser({ password })`. A `same_password` error counts as success, since the typed password is already the current one. Any other failure drops the local session and shows a failure screen that asks for a new link.
4. Auth deletes every session of the user when the password changes, so the action signs in again with the new password. Everywhere else the user had a session is closed, which is what you want after a recovery.
5. Admins go to `/admin` and clients to `/`. A blocked client gets no recovery email, but if one holds a link from before being blocked they can change the password and do not keep the session, like in the login: they land on `/ingresar`.

The eligibility filter lives in the app, not in Auth: anyone can call Auth's `/recover` directly with the public key, which sends the recovery email to any existing user. That is acceptable because using the token still requires access to the inbox, and Auth's captcha (see Captcha) makes the call need a Turnstile token.

Setup on each hosted project (demo and production), in addition to the sign-up setup: `content_path` only works locally, so paste the subject and the HTML of `recovery.html` in the dashboard (Authentication > Email Templates > Reset password). The link lasts as long as the sign-up one (`otp_expiry`).

### Captcha

Cloudflare Turnstile in Managed mode protects the forms that call Auth: sign-up, login (client and admin), password recovery, and the two that sign in after a change of password (`/auth/confirm` and `/auth/restablecer`). Most visitors see nothing: the widget uses `appearance: "interaction-only"` (still Managed, not Cloudflare's Invisible mode), so it is visible and takes space only when Cloudflare needs a click, and the submit button text is the only feedback otherwise. It limits probing of CUITs and automated sign-ups that fill the approval queue.

Auth cannot enable it per endpoint: with `[auth.captcha]` on, `/signup`, `/token` (password login) and `/recover` all require a token. That is why every form that reaches them has the widget, and why nothing else may call them without one.

- `useCaptcha` (`src/ui/useCaptcha.tsx`) renders the widget and a hidden `captchaToken` input. The submit button stays disabled, with a status text, until a token exists. A token works once, so the widget is reset every time the form action returns.
- The actions pass the token as `options.captchaToken` (`resetPasswordForEmail(email, { captchaToken })` in recovery). Auth rejects with `captcha_failed`, which shows "Recargá la página e intentá de nuevo".
- Recovery sends only for eligible emails, in `after()`. A rejection there would reveal which emails are registered, so only a missing token shows an error (before responding, for every email) and a rejected one is logged with code and status.
- `/auth/confirm` and `/auth/restablecer` check that a token exists before spending the link. After the change the sign-in is best effort: if Auth rejects the token the user logs in by hand.
- If `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is unset the buttons stay disabled with the load-failure text and the console names the variable.

Setup:

- Locally, in tests and in the demo, use Cloudflare's test keys, which accept every token: site key `1x00000000000000000000AA` in `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (`.env.local`) and the matching secret `1x0000000000000000000000000000000AA` in `[auth.captcha]` of `supabase/config.toml`. After changing `config.toml`, run `pnpm db:stop && pnpm db:start`. With these keys the captcha protects nothing, which is accepted for the demo because it holds fake data only. On the demo project, set the test secret in the dashboard and the test site key in the Netlify environment.
- In production, create the widget in the shared project's Cloudflare account (never real keys in the demo). Put the site key in the hosting environment as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (it is public; redeploy after setting it) and the secret key in the Supabase dashboard (Authentication > Attack Protection > Enable CAPTCHA protection, provider Turnstile). The widget's hostnames must include the site's domain.
- Enable the captcha in the hosted dashboard (demo included) only after the widget is deployed with its site key. Otherwise every sign-up, login and recovery fails. Do not use `supabase config push`.

### Login

`/ingresar` is one panel with two halves: login with email and password (`signInWithPassword`), and the sign-up form. The session lives in cookies managed by `@supabase/ssr`: `src/proxy.ts` refreshes it on every request, and `src/auth/sessionClient.ts` builds the server client that reads it. The cookies are `httpOnly`, `sameSite=lax` and `secure` in production (`src/auth/cookieOptions.ts`), since the app has no browser Supabase client. `?next=` sends the client back to the page they came from; `safeNextPath` accepts only paths inside the site, and not `/ingresar` itself, which would reload forever for a signed-in user. A signed-in user (client of any status, or admin) who opens `/ingresar` is redirected to `next`, or to `/`: the page checks `getViewer()` inside its Suspense boundary, so the shell still prerenders. The redirect is a full page load (`location.replace`, `FullPageRedirect`), not a client navigation: one would keep the layout already on screen, so a tab opened as a guest would keep its guest header after signing in elsewhere.

`getViewer` (`src/auth/viewer.ts`) reads the user and their own `clients` row (RLS) once per request. The header, the strip under it and the catalog use it:

- `approved`: the catalog queries run with the client's session, so `product_prices` opens to them.
- `pending`: stays signed in, sees a strip saying the account is under review, and no prices.
- `blocked`: the login action signs them out and `/ingresar` shows a notice with the distributor's email. If a signed-in client is blocked later, they see the same notice in the strip and no prices.
- No `clients` row and `is_admin()` true: an admin (`kind: "admin"`). No strip; the header shows "Administrador" with "Panel" and "Salir". The catalog queries run with their session and RLS opens `product_prices` to them. `getViewer` asks `is_admin()` only when there is no `clients` row.
- No `clients` row and not an admin (a sign-up never confirmed): stays signed in, sees a generic strip and no prices.

### Admin panel access

`/admin` is bookmarked, with no link from the public site. Without a session it shows its own admin login (`logInAdmin`); with an admin session it shows the panel; with any other session it answers 404. The login shares the Supabase sign-in with the client login (`src/auth/signIn.ts`), then checks `is_admin()`: a user who is not an admin is signed out locally and gets the same message as wrong credentials, so the screen does not reveal who is a client. Every admin page and action must check `is_admin()` on the server; RLS is the last barrier and `getViewer` only decides what the UI shows.

The panel has an icon rail (`app/admin/layout.tsx`) that only an admin sees. It expands over the content on hover and keyboard focus. It has four sections: Clientes, at `/admin`, Pedidos, at `/admin/pedidos`, Catálogo, at `/admin/catalogo` (see Admin catalog), and Configuración, at `/admin/configuracion` (see Site settings). Clientes:

- **Para aprobar:** up to 3 cards with the newest pending clients, with Aprobar and Bloquear, and a count of how many more are waiting. The registration day is counted in Argentine time.
- **Clientes:** the approved or blocked clients (`?estado=bloqueados` for the blocked) in a `DataTable` with the columns Cliente (shown name), Ciudad, "Monto mínimo requerido" (a switch per row, named after the client) and Acciones (Ver datos, and Bloquear or Desbloquear). Sorted by name; `?orden=storeName` or `?orden=city` (`-` for descending) sorts by that column, and `?pagina=` and `?por-pagina=` page it like the catalog table (5, 10, 30, 50 or 100; cookie `datatable-clients-per-page`). The server reads every client once and sorts and cuts the page in memory (`clientsQuery.ts`).
- **Ver datos:** each card and row links to `/admin/clientes/<id>`, a page with the client's data in groups (Comercio, Contacto, Dirección, Cuenta, dates in Argentine time) and the status actions next to the name: Aprobar while pending, and Bloquear or Desbloquear. A "Pedidos" group holds the "Monto mínimo requerido" switch. The email comes from `get_client_email`. An unknown or malformed id answers 404.
- The switch calls `setMinimumRequired`, which calls `set_client_minimum_required`. The status actions (`app/admin/actions.ts`) re-check the admin on the server and call `set_client_status` with the admin's session, so the database checks it again. When `set_client_status` returns `true` (first approval) the action reads the address with `get_client_email` and sends the approval email (`src/email`). Its button opens `/ingresar#email=<address>`: the fragment never reaches the server logs, and the login form reads it to prefill the email and focus the password, then removes it from the URL. If that fails the approval stays and the notice warns the admin.

### Admin catalog

`/admin/catalogo` lists the products for the admin, who completes how they look; what Ventas 32 owns (code, name, rubro and subrubro, visibility, list price) is shown but not editable, and the database refuses those writes (see Catalog). It reads with the admin's session, so RLS also shows the products that are not active, with prices. Everything but the product being edited lives in the URL:

- **Table:** 5 products per page by default (`?pagina=`; `?por-pagina=` takes 5, 10, 30, 50 or 100 and is left out of the address when it is 5; changing it goes back to page 1). The size the user chooses is remembered per table in the cookie `datatable-catalog-per-page` (`src/ui/pageSize.ts`: path `/admin`, one year, `SameSite=Lax`; a cookie and not local storage because the server paginates and must know it on the first render): a valid `?por-pagina=` wins over the cookie, the cookie over the default, and any other value is ignored; the links the page builds leave `?por-pagina=` out only when it is the saved size, so a shared link keeps its own, ordered by shown name and code. `?orden=name` or `?orden=price` sorts by that column ascending, `?orden=-name` or `?orden=-price` descending; an explicit order replaces the match rank of a search, price orders by the embedded `product_prices(price)` with products without a price last, and any other value is the default order. Clicking a header writes it and drops `?pagina=`. The column filters narrow the rows (see Filters). Each row shows the number of photos out of 5, the shown name and code, the category in its own column ("Categoría › Subcategoría" for a subcategory, an amber "Sin categoría" chip when it has none), chips (Para revisar, Oferta, Novedad) on the name line, the list price (struck through above the sale price when the product is on sale) and the Agotado switch. The photo cell shows the main photo (`product_images` ordered by `position`, through `imageUrl`). A click on the row opens the drawer, whose previous and next arrows (and "Guardar y seguir") cross pages: the page query reads one extra row on each side of its window and the first and last rows link to the adjacent page with that product open.
- **Selection and bulk actions:** each row has a checkbox, and the header one ticks or clears the page (not in the read-only view). The selection lives in the table's state, keyed by the view (`catalogHref(query)`), so a new page, search or filter starts empty; opening the drawer keeps it. While at least one row is ticked a navy bar sits over the table, and stays at the top of the screen (under the phone's admin bar) while the table scrolls by: the count, "Asignar categoría" (the same searchable list, in a white button; choosing applies it to every ticked product), "Marcar agotados" and "Quitar selección"; ticked rows get a light blue fill. `assignCategory(codes, categoryId)` sets `category_id` of all the codes in one statement. `markSoldOut(codes)` sets `is_sold_out` on the products without variants in one statement and skips the ones with variants, since sold out is the variants' decision; its notice says how many were skipped ("N productos con variantes no se marcaron: se marcan desde sus variantes."). Both take at most 100 codes and re-check the admin. The rows change and the selection clears at once; if the save fails the rows go back, the selection comes back and the `settle` notice shows. "Marcar agotados" shows every ticked row as sold out until the server answers, then the products with variants go back, with the warning.
- **Filters:** each column filters from its header and every filter lives in the address: `?q=` (Producto: name or code, with the `search_text` words and the `match_rank` order), `?categoria=` (Categoría: a category slug, which includes its subcategories, or `_sin` for the products listed in Ventas 32 without a category, so the site hides them; a slug never has an underscore, so a category called "Sin categoría" (slug `sin-categoria`) is still a category), `?foto=con|sin` (has a `product_images` row or not), `?oferta=si|no` (`discount_percent` is not null or is null), `?agotado=si|no` (`sold_out`), `?revisar=si` (the product has a `product_reviews` row) and `?novedades=si` (`new_until` is today or later, in Argentine time). They add up. The default view, Visibles, is what the site shows (`is_active`); with `categoria=_sin` the base is the listed products without a category, and every other filter narrows that base. An invalid value is ignored, a change of filter drops `?pagina=`, and the generated links never carry `?filtro=`. `?estado=no-listados` is a separate read-only view of the products Ventas 32 does not list: no selection, switch or panel; only the search narrows it and the other filters are dropped. Old `?filtro=` links keep working: on reading, `sin-foto` becomes `foto=sin`, `revisar` becomes `revisar=si`, `agotados` becomes `agotado=si`, `novedades` becomes `novedades=si`, `oferta` becomes `oferta=si` and `sin-categoria` becomes `categoria=_sin` (an explicit param wins). The quick filters (`PILLS` in `catalogQuery.ts`: Sin foto, Para revisar, Novedades, En oferta, Sin categoría) are the same conditions: a pill adds its param to the current ones, is on exactly when the param is set, and removes it when clicked. The count of each pill is the number of rows with the current filters plus its own condition (Visibles: every visible product, with no filter; No listados: the unlisted view with the search), so the counters follow every active filter. Visibles is the reset: its link clears every filter, the search and the unlisted view (keeping the order and the page size), and it is on only when no filter at all is set. The total of the view is the count of the listing query itself (a page past the last one asks for it on its own). Agotados has no pill, only its column filter.
- **Agotado:** the row switch calls `setSoldOut(code, soldOut)`, which runs `set_sold_out(p_code, p_sold_out)`; the function returns whether the product was changed. The switch is optimistic and goes back with a notice if the server says no or cannot be reached.
- **Drawer:** `?producto=<code>` opens a modal drawer over the table; closing it removes the parameter. It shows the Ventas 32 data as read-only fields (original name, rubro and subrubro, list price, listed); a banner for a product for review, with the previous and the current name and Ya lo revisé, which deletes the `product_reviews` row; and the form: display name (empty shows the Ventas 32 name), description, minimum quantity and step (the minimum must be a multiple of the step, checked as the admin types), Categoría (a button that looks like a select and opens a searchable list, `CategoryPicker` over `src/ui/Picker.tsx`: typing narrows categories and subcategories ignoring case and accents, and each option says "categoría" or "en <Categoría>"; choosing one sets `category_id` directly, and a product without one is hidden from the site; the empty value reads "Elegí una categoría" and the field cannot be cleared). A product without a category has an amber "Sin categoría" badge in the drawer header and, under the field, "Sugerida: Escritura › Bolígrafos · Usar": the category that holds most of the other products with the same `rubro_code` and `subrubro_code` (`suggestCategory` in `adminProducts.ts`, computed only for a product without a category, none when no other product with those codes has one). Usar fills the field; it still saves with Guardar, then an Oferta section: the list price (read-only) beside the sale price (whole pesos, disabled when the product has no price row, under the list price, with the discount shown), and under them "Oferta hasta", the last day of the offer (disabled without a sale price, emptied with it, with "7 días" and "30 días" buttons below the date that fill today plus that many days in Argentine time, "Quitar" to clear it, and a "Venció" pill beside the title, with no discount, once the date is past); then in Estado the Novedad date (editable, with a "30 días" button and a way to clear it) and Agotado. The offer end is sent only when it changed, so a sale price with cents is not rewritten by it. Neither field is ever adjusted to fit the other: an inconsistent pair is flagged on the minimum and blocks saving. The drawer starts with the photo strip (see Photos below). `validateProduct` repeats the database checks so the form explains them. Guardar and Guardar y seguir never wait for the server (see Optimistic changes): Guardar leaves the form clean at once, Guardar y seguir also opens the next product of the page at once, and it just moves on when there is nothing to save. The arrows keep the neighbours the product had when it opened (`useNeighbours`), because a save can move it to another page or out of the filter and the revalidated page then no longer lists it. "Cantidad mínima" and "Se vende de a" have a tooltip each. A sale price with cents that the form did not touch is not rewritten, since the form shows whole pesos.
- **Photos:** the browser shrinks each file before sending it (`photoResize.ts`): `createImageBitmap` and a canvas, longest side 1600 px, JPEG at quality 0.85, retried once at 0.7 if it is over 900 KB, and refused if it is still over. JPEG, PNG and WebP are accepted as input and all become JPEG (no new dependency). The files go up five at a time, each in its own request to `POST /admin/catalogo/fotos` (a route and not a Server Action, because Next runs the actions of a page one at a time): `stagePhoto` re-checks the admin, the type (`image/jpeg`) and the size (at most 1,000,000 bytes) and uploads to `{code}/{uuid}.jpg` with the admin's session, without touching the product. In the drawer, adding, deleting and reordering are a draft (`usePhotoDraft`) until Guardar or Guardar y seguir, which wait for the uploads and call `saveProductPhotos`: the function `save_product_images` adds, deletes and numbers the rows in one transaction, and then the files of the deleted ones are removed. Discarding the draft removes the files already up (`discardPhotoFiles`, which spares any file a row uses); closing the browser in the middle leaves them, which is harmless. Photos are reordered by dragging with pointer events (`useReorderDrag`, shared with the variants and the categories) or with the arrow keys. Photos are added from the drawer strip (several files at once, stopping at 30 with a notice) or by dropping image files on a row's photo cell, which has no Guardar and saves them at once (`appendProductPhotos`).
- **Categories:** `/admin/catalogo/categorias` (the second tab) is the shop's tree. The tree is edited in place, each change saved at once and optimistic (`categorias/actions.ts`: `createCategory`, `renameCategory`, `deleteCategory`, `reorderCategories`, `setCategoryStyle`). A new category goes last in its level, added from the row at the end of the tree or of an open category; its slug comes from the name (accents removed, lowercase, hyphens) with `-2`, `-3` when taken, and it is kept when the category is renamed, so links keep working. Reordering calls `set_category_order(parent_id, ids)` (`parent_id` null for the top level), which renumbers the level 1 to n in one statement and raises `23514` unless the list is exactly that level. A category is deleted only when it has no subcategories and no products: the restrict keys refuse it (`23503`) and the action answers with one message. Each row shows how many subcategories and products it holds, read with an embedded count (`products(count)`); each top-level row has an icon and a color picker (`setCategoryStyle`, validated against `categoryStyle.ts`), and a new category starts with the defaults (`tag`, `sky`); subcategories have neither. A category created in the tree is already usable (rename, move, add subcategories) before the server has it: the id is made in the browser (`createCategory(name, parentId, id)`).
- **Optimistic changes:** nothing in the catalog waits for the server. Every change (the product form with its photos and variants, the review banner, the row switch, the bulk bar, the category tree) shows at once and is saved in the background (`useSave` in `catalogo/useSave.ts`). A saved change says nothing; only a failure ("No pudimos guardar. Revisá la conexión y probá de nuevo." from `settle`, or the server's message) or a warning shows a notice, and the screen goes back to what the server has. No control is disabled while a save runs, so the admin can make many changes in a row. Server Actions of one page reach the server in the order they were called (Next's router queues them one at a time: `dispatchAction` in `next/dist/client/components/app-router-instance.js`), so what comes later can rely on what came before: new categories get their id in the browser and can be renamed, moved or deleted at once. When one of them fails, the ones that depended on it fail too; the first failure notice stays on screen and the later ones do not replace it. A navigation that starts while a save runs discards the save's state update, but Next refreshes the page once its queue is idle. The photos and variants of the drawer are whole lists: a save ignores ids the database no longer has and puts rows it did not know last, so it never fails because of another one. In the drawer, the form compares itself with what the server has or will have once the save lands, takes the server's values only when they change and only for fields the admin has not touched since, and waits for the saves in flight before doing so. A failed save goes back to what the server last confirmed, so two saves in a row that fail leave every edit unsaved. If "Guardar y seguir" fails after the admin moved on, the notice names the product ("No pudimos guardar el producto 41210. Volvé a abrirlo: tus cambios siguen en el formulario.") and the fields it was saving are put back over the fresh server values the next time that product opens, or into the form if it is already open again (`failedEdits` and `openForms`, in memory: a reload loses them); a later save that works clears them. The form checks the fields with `validateProduct` before saving, so a rejected field shows next to it without a round trip. Each new photo sits in the strip from the start (dimmed while it waits, with a spinner while it goes up, clear with a check once it is ready) under a "Subiendo fotos: 3 de 12" bar. Closing the drawer (its button, Escape or a click outside) with unsaved changes, in the fields, the photos or the variants, asks whether to discard them, and so does the browser on a reload; the browser's Back button does not ask yet. The files of photos a save carried are never discarded, because that save may still be running or be tried again, and a save refuses a new photo whose file is gone. Notices are drawn inside the open drawer (`src/ui/toastHost.ts`), because a modal dialog covers the page and makes it inert. Dragging a category or subcategory shows what is dragged under the pointer and a blue bar where it lands, as for photos and variants. Deleting a variant takes one click; a category takes two, because its guard tooltip explains why it may not be deleted.
- **Variants:** the drawer's "Variantes" section (`VariantsEditor`) adds, renames in place, marks sold out, reorders and deletes variants. The changes are a draft (`useVariantDraft`, which shares `useDraftSave` with the photos) until Guardar or Guardar y seguir, which call `saveProductVariants`: the function `save_product_variants` deletes, updates, adds and numbers them in one transaction. The editor makes the id of a new variant. Each variant's switch has an "Agotado" tooltip instead of a label. A blank name or one the product already uses is refused in the form and again by the database (`23514`, `23505`). The order is `variants.position`: a new variant goes last. `set_variant_order` stays only for the version already deployed. Deleting a variant also deletes the cart lines that hold it (`cart_items` cascades); sent orders keep theirs. Sold out is the variants' decision (`sold_out()`), so a product with variants has no Agotado switch in the form and the form sends no flag; the first variant of a sold-out product starts sold out. Drag and drop uses pointer events (`src/ui/useReorderDrag.ts`), so it works with mouse and touch, and the grip also moves with the up and down arrow keys.
- **Tabs and loading:** clicking Productos or Categorías marks that tab active at once and swaps the body for the skeleton of the target view (`CatalogBody`, with the target kept by `CatalogLoadingProvider`); pills, pagination and the column filters fade the current list while the next one loads (`LoadingFrame`). The category filter of the header is the same searchable picker as the drawer's, with "Sin categoría" and, for each category, "Todo <Categoría>" (it and its subcategories) before its subcategories.
- **Tab badge:** the Productos tab shows an amber "N sin categoría" chip beside its count while N listed products have no category (`getCatalogTabCounts`, independent of the search and the filters), and nothing when there are none.
- **Actions** (`app/admin/catalogo/actions.ts`): `setSoldOut`, `saveProduct`, `markReviewed`, `assignCategory` and `markSoldOut` re-check the admin on the server, write with the admin's session, verify the rows the database returned and revalidate `/admin/catalogo`. The public pages need no invalidation: the catalog is dynamic.

### Ventas 32 sync

The products and the prices come from Ventas 32, not from the panel. An agent in the distributor's PC (`ventas32-agent/`) uploads `FRGVLP00.DBF` (prices), `FTGVAR00.DBF` (articles), `FTFFCC00.DBF` (rubros) and `FTFFCCSR.DBF` (subrubros) to `POST /api/ventas32/sync`; all the logic is on the server, so changing it never needs a visit to that PC.

- **Auth:** `Authorization: Bearer <VENTAS32_SYNC_TOKEN>`, compared in constant time (`src/ventas32/bearer.ts`). 401 on a wrong token, 503 when the variable is not set. `src/proxy.ts` skips `/api/ventas32`, since the agent has no session.
- **Body:** `multipart/form-data` with one gzip-compressed field per file, named by its base name (`FRGVLP00`). Fields it does not know are ignored, so more files can be added later. A file expands to at most 20 MB. Vercel caps request bodies at 4.5 MB, which the agent guards.
- **Reading:** `src/ventas32/dbf.ts` parses the dBase III file with no dependency. It refuses a file whose version, required fields (type and length) or size (`header + records × record length`, plus the optional end mark) do not match, which also catches a copy torn while Ventas 32 was writing. Text fields are decoded as code page 850, the DOS code page of Ventas 32 (`src/ventas32/cp850.ts`); latin1 would turn `Ñ` into `¥` and `º` into `§`. Deleted records are skipped. `src/ventas32/priceList.ts` keeps list 1 (`CLISTA = 1`; the other lists are old prices), normalizes the codes (`src/ventas32/code.ts`: a numeric code loses its padding zeros, `0000033030` becomes `33030`; a code with letters is only trimmed) and, for a code that appears twice, keeps the row with the latest `FECHA_MOD` (the later row when the dates tie). A row with a blank code or a price from 1e10 on (the column would overflow and abort the whole update) is skipped and counted as `invalid_rows`; a file with no usable row of list 1 is refused.
- **Articles:** `src/ventas32/articles.ts` reads the three new files. Ventas 32 never deletes an article, it marks it "no listado", so a product is listed when `ACTIVO` is true and `EN_LISTA` is `S`; the name is `DESC` (`DESCL` is ignored: it keeps the previous product when a code is reused). The rubro and subrubro names are resolved in TypeScript (`FTFFCC00` rows with `CTRG = R`, and `FTFFCCSR`) and stored with their codes as plain numeric text (`3`, not `0003`). A row with a blank code or name is skipped and counted (`product_invalid_rows`); a code that appears twice keeps the last row (`product_duplicates`); a file with no usable article is refused. The four files are required: without one the sync answers 422 and applies nothing.
- **Result:** the products and the prices go to `apply_ventas32_sync` (see Catalog). A layout or file error, or the unlist guard above, answers 422 (the failed row keeps the guard's message, which the panel tooltip shows), and any other error (the database refusing the sync, an unexpected exception) answers 500; both record a failed `ventas32_syncs` row with the reason, and the agent retries on its next run, so the panel never keeps showing a stale "all good". Success answers 200 with the counts. Prices are never logged.
- **Setup:** `VENTAS32_SYNC_TOKEN` is a long random secret, set in the host and in the agent's `config.json`. `CRON_SECRET` is another one, only for the alert.
- **Initial categories:** the sync never writes `category_id`, so a new product waits in "Sin categoría" with a suggestion. The first load is done once, by hand, with `supabase/scripts/ventas32-initial-categories/initial-categories.sql` (see its README): a psql script that creates the category tree and sets the category of the products that have none, from the per-code overrides (applied only while the product still has the expected name) and from the rubro and subrubro mapping. It is a dry run (report plus summary, then rollback) unless run with `-v apply=true`, it is idempotent, never changes a category already set and stops if a slug already exists under another parent.
- **Display names:** the sync never writes `display_name` or `description` either. A proposal of readable names, kept outside the repo as a CSV, is loaded once by hand with `supabase/scripts/ventas32-display-names/display-names.sql` (see its README): a dry run by default, it fills only empty names and descriptions and sets the minimum and step from the box quantity where they still are 1 and 1, so running it again changes nothing.
- **Status in the panel:** beside the title of `/admin/catalogo`, a line reads "Ventas 32: sincronizado hace 12 min" from the latest `ventas32_syncs` rows (`Ventas32Status.tsx`). It turns red when there was never a sync, when the last attempt failed (a Spanish line plus the stored reason, in English, in a tooltip, and the time of the last good one) or when the last success is over 48 weekday hours old (`isStale` in `src/ventas32/staleness.ts`, shared with the alert), which means the agent stopped. Only Monday to Friday in Argentina time counts, because the distributor's PC is off on weekends and holidays; there is no holiday calendar, so a long break (Carnaval, Semana Santa) may raise one false alarm. A disclosure lists the codes of the last good sync that have a price but are not in the article file (the first 200).
- **Stale alert:** `GET /api/ventas32/alert`, called hourly by the cron in `vercel.json` with `Authorization: Bearer <CRON_SECRET>` (Vercel sends it when the variable is set; 503 when it is not), emails `site_settings.email` once the last success is over 48 weekday hours old and again every 24 weekday hours while it stays stale (`shouldSendStaleAlert`; the email says it can be ignored if nobody worked those days). The time of the last email is kept in the single row of `ventas32_alert_state` and saved only after the email was sent: a failed send answers 502 and the next hourly run retries. If the send time cannot be saved after a successful send it answers 500, and the next run sends again. With no successful sync ever it sends nothing, because the panel already shows "never synced" in red. Crons run on production deploys only.

### Creating an admin

Admins are added by hand in each environment (local, demo, production), because the user id differs in each database. Admins have no sign-up flow.

1. Create the user: Supabase Studio, Authentication, Add user, with email and password, and auto-confirm on. The password needs at least `minimum_password_length` characters (8); a shorter one fails with a generic "API error" in Studio.
2. Add it to `admins` in the SQL editor:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'admin@example.com';
   ```

## Reading data from the app

Server code reads with `@supabase/supabase-js` as the anonymous role, so RLS decides what comes back. The exceptions are the sign-up action, which also uses the secret key, and the reads of an approved client or an admin (see Login), which use their session. The URL and key come from `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`pnpm db:status` prints the local values for `.env.local`). Queries start with `await io()` from `next/cache`, so `pnpm build` never needs the database. `categories` stores each top-level category's icon and accent as keys; the closed lists and the icons and colors behind them live in `src/catalog/categoryStyle.ts`. Product photos are shown with `next/image` from their public Storage URL; `next.config.ts` allows that URL, and 127.0.0.1 in development.

The home rails read through `src/catalog/home.ts` (up to 12 products each; an empty rail is not rendered). When either is empty, a "Conocé nuestros productos" rail fills in: 12 active products that are neither news nor offers, by name, those with a photo first. The top-level categories always close the page as tiles. Offers show the 12 biggest discounts, biggest first, in one query that filters and orders by `discount_percent`, which anon can read without seeing prices. A product on sale shows the `oferta` badge and its percentage everywhere, and `oferta` wins over `nuevo`. Card queries do not select `description` or `category_id`; only the product page does.

## Troubleshooting

- **"Cannot connect to the Docker daemon" or similar:** Docker Desktop is not running. Start it and retry.
- **Port already in use:** the stack uses ports 54320 to 54325. Stop whatever holds them, or run `pnpm db:stop` in other Supabase projects.
- **Windows:** Docker Desktop needs WSL 2 enabled.
- **CI `migrations` job shows `toomanyrequests`:** the public image registry throttles anonymous pulls from shared GitHub runners. The CLI retries on its own; if the job still fails, re-run it. If that keeps happening, cache the images in CI, keyed by the Supabase CLI version.
