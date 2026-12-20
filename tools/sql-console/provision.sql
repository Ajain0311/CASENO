-- One-time provisioning by the database owner. Set the login password separately
-- with the provider or the psql password prompt. Do not grant role membership.
BEGIN;
CREATE ROLE caseno_console LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 4;
CREATE SCHEMA console_data;
REVOKE ALL ON SCHEMA console_data FROM PUBLIC;
GRANT USAGE ON SCHEMA console_data, public TO caseno_console;
GRANT SELECT (slug, name, config_version, is_enabled, is_playable) ON public.game_catalog TO caseno_console;
CREATE TABLE console_data.notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title varchar(150) NOT NULL,
 body varchar(5000) NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON console_data.notes TO caseno_console;
COMMIT;
