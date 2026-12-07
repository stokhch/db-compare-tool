'use strict';
// Импорт подключений PostgreSQL из файла паролей (pgpass.conf / .pgpass).
const fs = require('fs');
const os = require('os');
const path = require('path');

function pgpassPath() {
  if (process.env.PGPASSFILE) return process.env.PGPASSFILE;
  return process.platform === 'win32'
    ? path.join(process.env.APPDATA || os.homedir(), 'postgresql', 'pgpass.conf')
    : path.join(os.homedir(), '.pgpass');
}

/** Строка pgpass: host:port:database:user:password; «\:» и «\\» — экранирование. */
function parsePgpass(text) {
  const rows = [];
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const f = [''];
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '\\' && i + 1 < line.length) f[f.length - 1] += line[++i];
      else if (line[i] === ':' && f.length < 5) f.push('');
      else f[f.length - 1] += line[i];
    }
    if (f.length < 5) continue;
    const [host, port, database, user, password] = f;
    if (host === '*' || user === '*') continue; // из такой строки адрес не восстановить
    rows.push({ host, port: Number(port) || 5432, database: database === '*' ? 'postgres' : database, user, password });
  }
  return rows;
}

const key = c => [c.host, Number(c.port), c.database, c.user].join('|').toLowerCase();

/** Добавляет только отсутствующие подключения, существующие не меняет. */
function importPgpass(store) {
  const file = pgpassPath();
  if (!fs.existsSync(file)) throw new Error(`Файл не найден: ${file}`);
  const have = new Set(store.listConnections().filter(c => c.type === 'postgres').map(key));
  const result = { file, added: 0, skipped: 0 };
  for (const r of parsePgpass(fs.readFileSync(file, 'utf8'))) {
    if (have.has(key(r))) { result.skipped++; continue; }
    store.saveConnection({ ...r, type: 'postgres', name: `${r.user}@${r.host}/${r.database}` });
    have.add(key(r));
    result.added++;
  }
  return result;
}

module.exports = { pgpassPath, parsePgpass, importPgpass };
