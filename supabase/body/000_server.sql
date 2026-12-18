-- Run once as supabase_admin in the main `postgres` database, with the password
-- passed in: psql -v body_password="$BODY_DB_PASSWORD" -f 000_server.sql
-- Installed 2026-12-18.
create role body_authenticator login noinherit password :'body_password';
grant anon, authenticated, service_role to body_authenticator;

create database body;
-- Each side's API login can open only its own database.
revoke connect, temporary on database body from public;
grant connect on database body to body_authenticator;

-- Name every login that could already open Brain, then stop "everyone" from opening it.
do $$ declare r text; begin
  for r in select rolname from pg_roles where rolcanlogin and rolname <> 'body_authenticator' and rolname !~ '^pg_' loop
    execute format('grant connect on database postgres to %I', r);
  end loop;
end $$;
revoke connect on database postgres from public;
