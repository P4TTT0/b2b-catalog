# Ventas 32 display names

A one-time script, not a migration: it applies a proposal of readable product names from a CSV. Ventas 32 names are abbreviated and in capitals for invoices; `display_name` and `description` belong to the admin and the sync never writes them, so this does not touch Ventas 32 and is undone by clearing the fields.

The CSV has the header `code,display_name,description,box_quantity` (UTF-8, empty fields allowed). Products match by code, ignoring case. For each one it sets, only where the field is empty:

- `display_name` and `description`, from the CSV.
- `min_quantity` and `step` to `box_quantity`, when it is greater than 1 and the product still has 1 and 1.

Anything already filled in is kept, so running it again changes nothing. It stops without writing when `box_quantity` is not a positive integer or a code is repeated.

**The CSV holds real client data: never commit it (the repo is public).** Delete it from the container when done.

## Run it

1. Let the sync load the products first (`ventas32-agent/`).
2. Dry run: it writes nothing (the transaction ends in a rollback) and prints, in order: the CSV codes not found in the products, how many values it skips because the product already has one, and a summary of what it would set.
3. Apply: the same command with `-v apply=true`.

Everything runs through the local Supabase container (`supabase_db_<project_id>` from `supabase/config.toml`, here `supabase_db_distribuidora-lionel`), which must be running: for production it is only the psql client. On Windows Git Bash, first run `export MSYS_NO_PATHCONV=1` so `/tmp/...` is not rewritten.

Local:

```bash
docker cp names.csv supabase_db_distribuidora-lionel:/tmp/names.csv
docker exec -i supabase_db_distribuidora-lionel psql -U postgres -v ON_ERROR_STOP=1 -v csv=/tmp/names.csv [-v apply=true] < display-names.sql
docker exec supabase_db_distribuidora-lionel rm /tmp/names.csv
```

Production:

1. Put the Session pooler connection string in a file outside the repo (`conn.txt`), so it stays out of the shell history. Delete the file when done.
2. `docker cp names.csv supabase_db_distribuidora-lionel:/tmp/names.csv`
3. Always a dry run first, and read the report before applying:

   ```bash
   docker exec -i supabase_db_distribuidora-lionel psql "$(cat /path/conn.txt)" -v ON_ERROR_STOP=1 -v csv=/tmp/names.csv < display-names.sql
   ```

4. Apply: the same command with `-v apply=true`.
5. `docker exec supabase_db_distribuidora-lionel rm /tmp/names.csv`, and delete `conn.txt`.

The CSV header must be exactly `code,display_name,description,box_quantity`, in that order: anything else stops the run before any write. The SQL editor does not work: it has no `\if` or `\copy`.
