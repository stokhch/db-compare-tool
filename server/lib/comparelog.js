'use strict';
// Журнал расхождений: после каждого сравнения строки дописываются в data/compare-log/ГГГГ-ММ.csv
// (разделитель «;», UTF-8 с BOM — открывается в Excel), чтобы разбирать их позже.
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('./store');

const LOG_DIR = path.join(DATA_DIR, 'compare-log');
const HEADER = ['время', 'задача', 'вид', 'источник', 'приемник', 'раздел', 'объект', 'расхождение', 'в источнике', 'в приемнике', 'пояснение'];

const cell = v => {
  let s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (/^[=+\-@]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s; // чтобы Excel не принял значение за формулу
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const side = c => (c ? `${c.name || c.host || ''}${c.schema ? ` / ${c.schema}` : ''}` : '');

/** Строки расхождений из результата задачи: [раздел, объект, расхождение, источник, приемник, пояснение] */
function rowsOf(type, result) {
  if (type === 'schema-compare') {
    return (result.findings || []).filter(f => f.status !== 'ok')
      .map(f => [f.category, f.object, f.kind, f.source, f.target, f.message]);
  }
  if (type === 'data-compare') {
    const out = [];
    for (const t of result.tables || []) {
      if (t.status === 'equal') continue;
      out.push(['Итог по таблице', t.table, t.status, t.sourceRows, t.targetRows,
        t.error || `нет в приемнике ${t.missing || 0}, лишних ${t.extra || 0}, различаются ${t.different || 0}`]);
      for (const d of t.diffs || []) {
        const { type: kind, key, ...rest } = d;
        out.push(['Строка', t.table, kind, '', '', JSON.stringify({ key, ...rest })]);
      }
    }
    return out;
  }
  return null;
}

function logCompare(job) {
  if (!job.result) return null;
  const rows = rowsOf(job.type, job.result);
  if (!rows) return null;
  const head = [job.finishedAt, job.id, job.type, side(job.result.source), side(job.result.target)];
  const lines = (rows.length ? rows : [['', '', 'расхождений нет', '', '', '']]).map(r => [...head, ...r].map(cell).join(';'));
  fs.mkdirSync(LOG_DIR, { recursive: true });
  const file = path.join(LOG_DIR, `${String(job.finishedAt).slice(0, 7)}.csv`);
  if (!fs.existsSync(file)) fs.writeFileSync(file, '\uFEFF' + HEADER.join(';') + '\r\n', 'utf8');
  fs.appendFileSync(file, lines.join('\r\n') + '\r\n', 'utf8');
  return file;
}

const listLogs = () => (fs.existsSync(LOG_DIR)
  ? fs.readdirSync(LOG_DIR).filter(f => f.endsWith('.csv')).sort().reverse().map(name => ({ name, size: fs.statSync(path.join(LOG_DIR, name)).size }))
  : []);

module.exports = { logCompare, rowsOf, listLogs, LOG_DIR };
