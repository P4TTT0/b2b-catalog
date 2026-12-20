# Ventas 32 initial categories

A one-time script, not a migration: it creates the category tree and gives each product its first category, using a grouping of the Ventas 32 rubros and subrubros made by hand from the copy of 2026-11-11. After it runs, every product is independent: the admin owns the categories and the sync never writes them.

## Run it

1. Let the sync load the products first (`ventas32-agent/`), so there is something to categorize.
2. Dry run: `psql -v ON_ERROR_STOP=1 -f initial-categories.sql`. It writes nothing (the transaction ends in a rollback) and prints, in order: the rubro and subrubro pairs the mapping does not know, the overrides it will skip (code missing, or the product was renamed since), how many listed products will stay without category, and a summary of what it would set.
3. Adjust the mapping if the report asks for it (the block between `BEGIN MAPPING` and `END MAPPING`).
4. Apply: the same command with `-v apply=true`. It creates the missing categories by slug and sets `category_id` only where it is null (first the per-code override, then the rubro and subrubro mapping). It stops without changing anything when a slug already exists under another parent, or when the mapping names a category that is not in the tree. Running it again changes nothing.

Local: `docker exec -i supabase_db_distribuidora-lionel psql -U postgres -v ON_ERROR_STOP=1 [-v apply=true] < initial-categories.sql` (pass `-v` before the file is read; psql reads the script from stdin). Production: the same with the Supabase connection string (`psql "<connection string>" ...`). The SQL editor does not work: it has no `\if`, and it shows only the last result.

The mapping comes from the copy of 2026-11-11. Refresh it with the client's next full copy if the script is run later; the dry run lists what changed.
