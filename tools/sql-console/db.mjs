import pg from 'pg';
import { parse } from 'libpg-query';
import { readFileSync } from 'node:fs';

export const migration =
  typeof STUDIO_SQL !== 'undefined'
    ? STUDIO_SQL
    : readFileSync(new URL('../../scripts/three-minute-games.sql', import.meta.url), 'utf8');
const targets = JSON.parse(migration.split('$data$')[1]);
if (targets.length !== 155) throw Error('Unexpected rollout size');
export class Invalid extends Error {}
export async function inspect(sql) {
  let parsed;
  try {
    parsed = await parse(sql);
  } catch {
    throw new Invalid('Check the SQL syntax.');
  }
  if (sql.includes('\0') || parsed.stmts.length !== 1) throw new Invalid('Run one statement at a time.');
  const stmt = parsed.stmts[0].stmt;
  const kind = Object.keys(stmt)[0];
  const query = stmt[kind];
  const command = { SelectStmt: 'SELECT', InsertStmt: 'INSERT', UpdateStmt: 'UPDATE', DeleteStmt: 'DELETE' }[
    kind
  ];
  if (!command) throw new Invalid('Use SELECT, INSERT, UPDATE or DELETE.');
  if (['UPDATE', 'DELETE'].includes(command) && !query.whereClause)
    throw new Invalid('Include a WHERE condition.');
  function walk(node, depth = 0) {
    if (!node || typeof node !== 'object') return;
    if (depth > 80) throw new Invalid('Expression too complex.');
    if (node.RangeVar) {
      const { schemaname, relname } = node.RangeVar;
      if (schemaname !== 'console_data' && !(schemaname === 'public' && relname === 'game_catalog'))
        throw new Invalid('Use a listed schema and table.');
    }
    if (node.FuncCall) {
      const names = node.FuncCall.funcname;
      if (
        names.length !== 1 ||
        !['count', 'min', 'max', 'sum', 'avg', 'lower', 'upper', 'length', 'now'].includes(
          names[0].String?.sval,
        )
      )
        throw new Invalid('Function unavailable.');
    }
    if (
      node.withClause ||
      node.intoClause ||
      node.lockingClause ||
      node.TypeCast ||
      node.TableFunc ||
      node.RangeFunction ||
      node.A_Expr?.name?.length > 1
    )
      throw new Invalid('Unsupported SQL expression.');
    for (const child of Object.values(node)) walk(child, depth + 1);
  }
  walk(stmt);
  if (command !== 'SELECT' && query.relation?.schemaname !== 'console_data')
    throw new Invalid('Only console_data allows edits.');
  return command;
}
const tables = `SELECT table_schema AS schema,table_name AS name,column_name AS field,data_type AS type
 FROM information_schema.columns WHERE table_schema='console_data'
 OR (table_schema='public' AND table_name='game_catalog') ORDER BY 1,2,ordinal_position`;
async function connection(url, admin, task) {
  const client = new pg.Client({
    ...(typeof url === 'string' ? { connectionString: url } : url),
    connectionTimeoutMillis: 6000,
    statement_timeout: admin ? 30000 : 5000,
  });
  client.on('error', () => {});
  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query('SET LOCAL search_path=pg_catalog');
    await client.query("SET LOCAL lock_timeout='2s'");
    if (!admin) {
      const { rows } = await client.query(
        "SELECT 1 FROM pg_roles WHERE rolname=current_user AND rolname='caseno_console' AND NOT rolsuper AND NOT rolcreaterole AND NOT rolcreatedb AND NOT rolbypassrls",
      );
      if (!rows.length) throw new Invalid('Editor requires the dedicated caseno_console role.');
    }
    return await task(client);
  } finally {
    await client.end().catch(() => {});
  }
}
export function catalog(url) {
  return connection(url, false, async (c) => (await c.query(tables)).rows);
}
export function run(url, sql, command) {
  return connection(url, false, async (c) => {
    const read = command === 'SELECT';
    // Extended protocol rejects stacked statements. Use a single-use connection per operation.
    const result = await c.query({
      text: read ? 'SELECT * FROM (' + sql.trim().replace(/;$/, '') + '\n) AS result LIMIT 201' : sql,
      queryMode: 'extended',
      rowMode: 'array',
    });
    if (!read && result.rowCount > 200)
      throw new Invalid('Rolled back. Limit edits to 200 rows per operation.');
    const data = {
      columns: result.fields.map((f) => f.name),
      rows: result.rows.slice(0, 200),
      more: result.rows.length > 200,
      count: Math.min(200, result.rowCount),
    };
    if (Buffer.byteLength(JSON.stringify(data)) > 1500000)
      throw new Invalid('Result too large. Select fewer rows or columns.');
    await c.query('COMMIT');
    return data;
  });
}
export function rollout(url, apply) {
  return connection(url, true, async (c) => {
    const args = [JSON.stringify(targets)];
    const diff = await c.query({
      text: `SELECT g.slug,g.game_config->'sessionDurationSeconds',g.game_config->'targetScoreByFee',t.targets
     FROM public.game_catalog g JOIN jsonb_to_recordset($1::jsonb) AS t(slug text,targets jsonb) USING(slug)
     ORDER BY g.slug FOR UPDATE OF g NOWAIT`,
      values: args,
      rowMode: 'array',
    });
    await c.query(migration);
    await c.query(apply ? 'COMMIT' : 'ROLLBACK');
    return {
      columns: ['Game', 'Previous seconds', 'Previous targets', '180s targets'],
      rows: diff.rows,
      count: diff.rowCount,
    };
  });
}
