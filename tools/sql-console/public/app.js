const el = (id) => document.getElementById(id);
const value = (v) => (v === null ? 'NULL' : typeof v === 'object' ? JSON.stringify(v) : String(v));
function node(tag, text) {
  const n = document.createElement(tag);
  n.textContent = text;
  return n;
}
let config,
  second = false,
  release = false,
  pending,
  draft = 'SELECT slug, name, config_version\nFROM public.game_catalog\nORDER BY slug LIMIT 50;',
  timeout;
function expire() {
  location.reload();
}
async function api(op, params = {}) {
  const response = await fetch(location.pathname.startsWith('/dispdata') ? '/api/dispdata' : '/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, ...params }),
  });
  if (response.status === 401 && op !== 'state') {
    expire();
    throw Error('Session expired');
  }
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  clearTimeout(timeout);
  timeout = setTimeout(expire, op === 'login' ? 300000 : 900000);
  return result;
}
el('login').onsubmit = async (event) => {
  event.preventDefault();
  const field = el('credential'),
    secret = field.value;
  field.value = '';
  el('error').textContent = '';
  const btn = el('login').querySelector('button');
  btn.disabled = true;
  try {
    if (second) {
      await api('confirm', { code: secret });
      el('qr').removeAttribute('src');
      await openStudio();
    } else {
      const { qr } = await api('login', { password: secret });
      second = true;
      el('title').textContent = qr ? 'Set up authenticator' : 'Two-step verification';
      el('intro').textContent = qr
        ? 'Scan this code in your authenticator app, then enter the six digits to finish enrollment.'
        : 'Enter the current code from your authenticator app.';
      if (qr) {
        el('qr').src = qr;
        el('qr').hidden = false;
      }
      el('label').textContent = 'Authenticator code';
      Object.assign(field, {
        type: 'text',
        inputMode: 'numeric',
        maxLength: 6,
        pattern: '[0-9]{6}',
        autocomplete: 'one-time-code',
      });
      el('back').hidden = false;
      btn.textContent = 'Verify and open';
    }
  } catch (e) {
    el('error').textContent = e.message;
  } finally {
    btn.disabled = false;
    field.focus();
  }
};
el('back').onclick = el('logout').onclick = async () => {
  try {
    await api('logout');
    expire();
  } catch (e) {
    alert(e.message);
  }
};
function status(text, bad = false) {
  el('status').className = bad ? 'bad' : '';
  el('status').textContent = text;
}
function mode(isRelease) {
  if (!release) draft = el('sql').value || draft;
  release = isRelease;
  el('edit').classList.toggle('selected', !release);
  el('release').classList.toggle('selected', release);
  el('heading').textContent = release ? 'Three-minute games' : 'SQL editor';
  el('hint').textContent = release
    ? 'Pause launches and drain open rounds first. Preview runs the bundled SQL and rolls it back. Applying replaces custom targets for all 155 tick games.'
    : 'Select a table or write one SQL statement. Edits require a fresh code and are limited to 200 rows.';
  el('detail').textContent = release
    ? '155 games · 180 seconds · 4 targets'
    : 'SELECT · INSERT · UPDATE · DELETE';
  el('file').textContent = release ? 'three-minute-games.sql' : selectedTable;
  el('templates').hidden = release;
  el('sql').readOnly = release;
  el('sql').value = release ? config.migration : draft;
  el('apply').hidden = true;
  el('execute').textContent = release ? '▶　Dry run' : '▶　Run';
  el('execute').disabled = release && !config.configured;
  reset();
  if (el('execute').disabled) status('Migration connection disabled', true);
}
function reset() {
  el('pages').hidden = true;
  status('');
  const empty = node(
    'p',
    release ? 'Preview the changes to see previous and new targets.' : 'Run your query to see rows here.',
  );
  empty.className = 'empty';
  el('results').replaceChildren(empty);
}
let selectedTable = 'public.game_catalog';
const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
let columns = [];
function template(kind, offset = 0) {
  const cols = columns.filter((c) => c.schema + '.' + c.name === selectedTable);
  if (!cols.length) return;
  const table = quote(cols[0].schema) + '.' + quote(cols[0].name);
  const key = quote(cols.find((c) => c.field === 'id')?.field || cols[0].field);
  const fields = cols
    .filter((c) => !['id', 'created_at', 'updated_at'].includes(c.field))
    .map((c) => quote(c.field));
  const filter = '\nWHERE ' + key + " = 'replace-with-key'\nRETURNING *;";
  const options = {
    select:
      'SELECT ' +
      cols.map((c) => quote(c.field)).join(', ') +
      '\nFROM ' +
      table +
      '\nORDER BY ' +
      key +
      ' LIMIT 51 OFFSET ' +
      offset +
      ';',
    insert:
      'INSERT INTO ' +
      table +
      ' (' +
      fields.join(', ') +
      ')\nVALUES (' +
      fields.map(() => "'value'").join(', ') +
      ')\nRETURNING *;',
    update: 'UPDATE ' + table + '\nSET ' + (fields[0] || key) + " = 'new value'" + filter,
    delete: 'DELETE FROM ' + table + filter,
  };
  for (const b of document.querySelectorAll('[data-query]')) {
    b.disabled = b.dataset.query !== 'select' && cols[0].schema !== 'console_data';
    b.classList.toggle('active', b.dataset.query === kind);
  }
  el('file').textContent = selectedTable;
  el('sql').value = options[kind];
  reset();
  el('sql').focus();
}
for (const b of document.querySelectorAll('[data-query]')) {
  b.disabled = true;
  b.onclick = () => template(b.dataset.query);
}
el('sql').oninput = reset;
el('edit').onclick = () => mode(false);
el('release').onclick = () => mode(true);
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('sql').value);
    status('Copied');
  } catch {
    el('sql').select();
  }
};
function show(result, label) {
  const table = node('table', '');
  for (const [i, row] of [result.columns, ...result.rows].entries()) {
    const tr = node('tr', '');
    for (const v of row) tr.append(node(i ? 'td' : 'th', value(v)));
    table.append(tr);
  }
  el('results').replaceChildren(result.columns.length ? table : node('p', 'Operation completed.'));
  status(label + ' · ' + result.count + (result.more ? '+' : '') + ' rows');
}
function confirmWrite(command, sql) {
  pending = sql;
  el('action').textContent = command;
  el('warning').textContent = sql
    ? 'This edit will be committed immediately. Check the statement before approving.'
    : 'This updates the live catalog. Type APPLY 155 and enter a new code.';
  el('statement').textContent = sql || 'three-minute-games.sql';
  el('phrase').hidden = !!sql;
  el('phrase').required = !sql;
  el('approve').reset();
  el('modalError').textContent = '';
  el('modal').showModal();
}
el('cancel').onclick = () => el('modal').close();
el('apply').onclick = () => confirmWrite('Apply to 155 games', null);
el('approve').onsubmit = async (e) => {
  e.preventDefault();
  const code = el('otp').value;
  el('otp').value = '';
  const btn = el('approve').querySelector('.primary');
  btn.disabled = true;
  try {
    const result = await (pending
      ? api('query', { sql: pending, code })
      : api('apply', { confirmation: el('phrase').value, code }));
    el('modal').close();
    el('apply').hidden = true;
    show(result, 'Committed');
    refresh();
  } catch (err) {
    el('modalError').textContent = err.message;
  } finally {
    btn.disabled = false;
  }
};
el('execute').onclick = async () => {
  const sql = el('sql').value;
  const wasRelease = release;
  el('execute').disabled = true;
  el('apply').hidden = true;
  status('Running…');
  try {
    const result = await (release ? api('preview') : api('query', { sql }));
    if (wasRelease !== release || sql !== el('sql').value) return;
    if (result.confirm) return confirmWrite(result.confirm, sql);
    show(result, release ? 'Rolled back · preview valid for 5 min' : 'Returned');
    el('apply').hidden = !release;
    refresh();
  } catch (err) {
    status(err.message, true);
  } finally {
    el('execute').disabled = release && !config.configured;
  }
};
el('sql').onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
    e.preventDefault();
    el('execute').click();
  }
};
async function refresh() {
  config = await api('state');
  el('history').replaceChildren(
    ...config.history.map((h) =>
      node(
        'div',
        new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '  ' + h.action,
      ),
    ),
  );
}
async function openStudio() {
  await refresh();
  el('gate').hidden = true;
  el('studio').hidden = false;
  el('logout').hidden = false;
  mode(false);
  try {
    columns = await api('catalog');
    const groups = Object.groupBy(columns, (c) => c.schema + '.' + c.name);
    for (const [name, cols] of Object.entries(groups)) {
      const btn = node('button', name);
      btn.title = cols.map((c) => c.field + ' · ' + c.type).join('\n');
      btn.onclick = () => {
        mode(false);
        selectedTable = name;
        browse(0);
      };
      el('tables').append(btn);
    }
    if (!release) template('select');
  } catch (e) {
    el('tables').textContent = e.message;
  }
}
openStudio().catch((error) => {
  if (error.message !== 'Sign in again.') el('error').textContent = error.message;
  el('credential').focus();
});

async function browse(offset) {
  template('select', offset);
  const sql = el('sql').value;
  status('Loading records…');
  try {
    const data = await api('query', { sql });
    if (release || sql !== el('sql').value) return;
    const more = data.rows.length > 50;
    data.rows = data.rows.slice(0, 50);
    data.count = data.rows.length;
    show(data, 'Page ' + (offset / 50 + 1));
    el('pages').hidden = !offset && !more;
    el('previous').disabled = !offset;
    el('next').disabled = !more;
    el('previous').onclick = () => browse(offset - 50);
    el('next').onclick = () => browse(offset + 50);
    el('results').scrollTop = 0;
    refresh();
  } catch (e) {
    status(e.message, true);
  }
}
