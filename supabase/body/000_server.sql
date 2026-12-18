-- Run once as supabase_admin in the main `postgres` database, with the password
-- passed in: psql -v body_password="$BODY_DB_PASSWORD" -f 000_server.sql
-- NOT INSTALLED YET.
create role body_authenticator login noinherit password :'body_password';
grant anon, authenticated, service_role to body_authenticator;

create database body;
-- Each side's API login can open only its own database.
revoke connect on database body from public;
grant connect on database body to body_authenticator;
revoke connect on database postgres from body_authenticator;
