# SDBT's database

**Installed on 2026-12-18** on VM210, inside Brain's Postgres server (`sdsb-db`), as the database `body`.

| Piece | Where |
|---|---|
| API | `sdsb-body-rest`, in the stack's `docker-compose.override.yml`; password `BODY_DB_PASSWORD` in its `.env` |
| Public address | `https://sdsb-db.steveplancher.com/body/v1/` |
| Gateway route | `body-v1` in `volumes/api/envoy/lds.template.yaml`, and the `body-rest` cluster in `cds.yaml` |
| Tunnel | a `^/body/v1` rule for sdsb-db in `/etc/cloudflared/config.yml` |
| Nightly backup | `supabase-backups/body/`, 7 kept; restore tested on 2026-12-18 |

`000_server.sql` and `001_init.sql` + `002_ai_leases.sql` are what was run. Later changes go in new numbered files:
`docker exec -i sdsb-db psql -U supabase_admin -d body`, then `notify pgrst, 'reload schema'`.

## Keep in mind
- `body_authenticator` can open only `body`. Everyone's default right to open `postgres` was removed and each existing
  login named instead. **After a full restore of `postgres`, or when adding a new database login, redo that step.**
- A Supabase stack update can replace the two gateway files. If Body stops syncing after one, put the route back.
- Deleting an account must also run `select erase_user('<id>')` in `body`.

## Not installed yet (each needs Steve's OK)
1. AI: copy `supabase/functions/body-ai` to the stack's functions folder, let VM210 reach the local AI starter
   (10.0.0.12:11435, which accepts only the five agents today), then set `VITE_BODY_AI_URL` in Vercel.
2. Reminders: copy `supabase/functions/body-reminders`, give it its own secret, and run it every five minutes from `pg_cron`.
3. A second account, created by hand.
