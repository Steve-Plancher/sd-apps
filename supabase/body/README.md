# SDBT server setup (not installed yet)

Every step here changes Steve's server, so each needs Steve's approval first.

1. Take a fresh backup of Brain and confirm it restores.
2. Run `000_server.sql` in `postgres`, then `001_init.sql` and `002_ai_leases.sql` in the new `body` database.
   `revoke connect ... from body_authenticator` is not enough on its own: `postgres` still lets everyone
   connect through PUBLIC. Check which roles the stack uses, grant those, then revoke PUBLIC. Test Brain after.
3. Add a second PostgREST container that signs in as `body_authenticator`, uses database `body`, and has
   the same JWT secret as the main one. Route `/body/v1/` to it.
4. Add the `body` database to `/usr/local/sbin/agency-supabase-backup`. It copies only `postgres` today.
   Run it, then restore the copy into a scratch database and compare row counts.
5. Copy `supabase/functions/body-ai` and `body-reminders` to the stack's functions folder. Let this server
   reach the local AI starter (10.0.0.12:11435), which accepts only the five agents today.
6. Run `body-reminders` every five minutes from the existing `pg_cron`, with its own secret.
7. In Vercel, set `VITE_BODY_API_URL` and `VITE_BODY_AI_URL`. Until then the app keeps everything on the device.
8. Create the second account by hand. Deleting an account must also call `erase_user(id)` in `body`.
