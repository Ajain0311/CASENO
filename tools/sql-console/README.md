# CASENO SQL Studio

## Vercel deployment

The existing CASENO API serves `POST /api/dispdata` for [SQL Studio](https://caseno.vercel.app/dispdata). The web build includes the sign-in page. No separate host or Vite environment variable is required. Only the production hostname is enabled. Protect both paths with Vercel Firewall IP rules for the owner. The console shares the player's browser origin, so use a dedicated browser profile and keep the standalone option below for stronger isolation.

1. As the database administrator run [provision.sql](provision.sql) once on the application database. Assign the limited role a fresh password with the database provider. Verify PUBLIC grants as described below. Set **SQL_STUDIO_EDITOR_URL** in Vercel Production to its verified TLS PostgreSQL connection URI. Never use the application login here.
2. Generate a random 32-byte hex key in a password manager. Back it up and set **SQL_STUDIO_KEY** in Vercel Production. Keep both variables server-only. Confirm that the API's **ALLOWED_ORIGINS** includes `https://caseno.vercel.app`. The API uses its existing **DATABASE_URL** only for Studio authentication state and audit history.
3. In a trusted Bash terminal at the repository root inject the same **SQL_STUDIO_KEY** and the application's **DATABASE_URL** through your secret manager. Use a new, unique 16–256 character owner password. The setup creates a private schema using the application database login and refuses to overwrite an existing owner.

```bash
cd tools/sql-console
pnpm install --frozen-lockfile --ignore-scripts
node bundle.mjs
read -rs -p 'New SQL Studio owner password ' pass
printf '%s' "$pass" | node setup-postgres.mjs
unset pass
```

4. Redeploy production after changing Vercel variables. Open `/dispdata`, enter the new password and scan the QR code on first login. A missing key or editor connection disables sign-in. Changing the key without migrating the encrypted state prevents access. PostgreSQL stores the encrypted owner record, hashed session IDs, replay counter and the latest 500 events. No public registration endpoint exists.
5. Only for the fixed game rollout, optionally supply **SQL_STUDIO_ROLLOUT_URL** in production using the separate temporary role described below. Remove it and redeploy after use. The editor never uses this connection.

## Standalone deployment

A single-owner console for a private HTTPS host. Run it as one persistent Node 24 service on a dedicated origin behind an IP allowlist or private network. It is separate from the player app and Vercel functions. The service does not change the database on startup.
![Dry run against a disposable PostgreSQL catalog](preview.png)

### Provision once

1. Run [provision.sql](provision.sql) once in the target PostgreSQL database as its administrator. Set a **new** password for the limited login through the provider or the psql command `\password caseno_console`. Verify that PUBLIC has no grants on sensitive tables, functions or schemas. Do not give this login additional role memberships. Use a direct TLS connection with a verified server certificate.
2. Place its connection URI in an owner-readable secret file outside the checkout. Set `EDITOR_URL_FILE` to that path. To enable the game update, mount a **different** migration connection at `ROLLOUT_URL_FILE`. Grant only the privileges required by [the bundled migration](../../scripts/three-minute-games.sql), including row locks, a session-table lock, catalog updates, version and audit inserts. Remove the migration connection after use. Never use the migration role for editor queries.
3. Create a persistent private directory and a separate 32-byte key file. Protect and back up both independently. Use a hidden prompt to initialize the owner in the config database. The command rejects a second owner. Use a fresh password from a password manager, since credentials shared in chat must be considered exposed.

```bash
cd tools/sql-console
pnpm install --frozen-lockfile
umask 077
export CONSOLE_STATE=/var/lib/caseno-studio
export CONSOLE_KEY_FILE=/run/secrets/studio-key
export EDITOR_URL_FILE=/run/secrets/studio-editor
export ROLLOUT_URL_FILE=/run/secrets/studio-migration
export CONSOLE_ORIGIN=https://studio.example.com
# Generate once in a secure persistent secret store. Never overwrite an existing key.
( set -C; openssl rand -hex 32 > "$CONSOLE_KEY_FILE" )
read -rsp 'New console password (16–256 characters): ' pass
printf '%s' "$pass" | node setup.mjs
unset pass
node server.mjs
```

Replace the example hostname with your private HTTPS origin, without a trailing slash. Supply the key through the host secret manager if the mount is read-only. The service reads secret files on startup. Make the state directory writable only to the service user. Route HTTPS to loopback port 8787, strip request-body logging, reject other Host headers and rate-limit requests at the proxy. Local development supports `http://127.0.0.1:8787`. No public HTTP origin is accepted.

For a container host build from the repository root with `docker build -f tools/sql-console/Dockerfile -t caseno-studio .`. Mount persistent storage at /state writable by uid 1000. Mount the named secret files read-only. Initialize with the same hidden prompt piped to `docker run --rm -i -v studio-state:/state caseno-studio node setup.mjs` if using a named volume. Attach that same volume on startup. Publish the container port only to the private ingress. The image includes the fixed SQL from the checked-out commit.

## Sign in and run

On first password login, scan the QR with an authenticator, securely back up the authenticator account, then enter the six-digit code. The QR expires after five minutes. The encrypted TOTP seed is saved only after verification. Later logins require password and TOTP. Wait for the next code before approving a write. Sessions expire after 15 minutes idle or one hour total. Eight failed checks in five minutes lock authentication temporarily. A restart clears sessions. Loss of the authenticator requires secured offline recovery by the server operator.

In **Three-minute games**, pause launches and drain rounds. Dry run runs the exact bundled statement and rolls it back. Review the table, select **Apply changes** within five minutes, type `APPLY 155` and enter a fresh code. The dry run takes locks temporarily. Apply runs against current data, so keep other catalog changes paused. The update replaces all four targets on 155 seeded games. Five legacy games are excluded.

In **SQL editor**, select a table to browse 50 rows per page and populate the editor. Use Ctrl/Command + Enter to run. The database role controls access. Editor writes are restricted to `console_data`, require a fresh TOTP and roll back above 200 rows. SELECT displays up to 200 rows. Use fully qualified table names. Multiple statements, DDL, procedural SQL, CTEs and unrestricted functions are disabled. Game catalog access is limited to the listed public metadata columns. To enable more tables, have the DBA create them in console_data and grant CRUD individually after reviewing triggers and foreign keys.

```sql
INSERT INTO console_data.notes(title,body) VALUES ('Release','Ready') RETURNING id;
SELECT * FROM console_data.notes;
UPDATE console_data.notes SET body='Reviewed' WHERE title='Release' RETURNING *;
DELETE FROM console_data.notes WHERE title='Release' RETURNING id;
```

Run each example separately. Audit history stores timestamps, operations and statement hashes. SQL text and row results are transient in the app. PostgreSQL or proxy logs may have separate retention settings. Run `pnpm test` for local authentication and statement-policy tests.
