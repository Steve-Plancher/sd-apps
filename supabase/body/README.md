# SDBT's database

Body sync is installed. Body uses a separate database and API with the same sign-in as Brain. The Body database is backed up, and a restore was tested.

`000_server.sql`, `001_init.sql` and `002_ai_leases.sql` are what was run. Put later changes in new numbered files. Refresh the API schema after applying schema changes.

## Keep in mind

- Keep the API logins limited to their own databases. Recheck database access after a full restore or when adding a database login.
- After a backend update, check that Body sync still works.
- Deleting an account must also erase its Body records. Use the account erasure function in the Body schema.

## Pending Steve's approval

1. Connect the Body AI function to a self-hosted model and configure `VITE_BODY_AI_URL`.
2. Deploy the Body reminder function with its own secret and schedule it for every five minutes.
3. Create a second account by hand.
