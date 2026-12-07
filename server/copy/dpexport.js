'use strict';
// Экспорт схем Oracle через Data Pump (DBMS_DATAPUMP): задание выполняет сервер базы,
// файлы появляются в его каталоге DATA_PUMP_DIR. Утилита expdp на этой машине не нужна.
const crypto = require('crypto');
const { connect } = require('../db');
const { getConnection } = require('../lib/store');
const { dpBlock } = require('../dump/plan');

const DIR = 'DATA_PUMP_DIR';

/** Параметры задания: имя, файлы и блок PL/SQL. */
function exportPlan(p, conn, now = new Date()) {
  const schemas = (p.schemas && p.schemas.length ? p.schemas : [conn.schema || String(conn.user).split(' ')[0]])
    .map(s => String(s).toUpperCase());
  const stamp = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace(/\D/g, '');
  const base = `${schemas[0].replace(/[^A-Z0-9_]/g, '_')}_${stamp}`;
  const jobName = 'DBCMP_' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const file = `${base}_%U.dmp`, logFile = `${base}.log`;
  const job = {
    jobMode: 'SCHEMA',
    schemaExpr: `IN (${schemas.map(s => `'${s.replace(/'/g, "''")}'`).join(',')})`,
    metadataOnly: p.content === 'schema',
    include: p.content === 'data' ? { paths: ['TABLE/TABLE_DATA'], names: {} } : null,
  };
  return { schemas, jobName, file, logFile, block: dpBlock({ operation: 'EXPORT', jobName, dir: DIR, files: [file], logFile, job }) };
}

async function runDpExport(p, ctx) {
  const c = getConnection(p.connId);
  if (c.type !== 'oracle') throw new Error('Data Pump работает только с Oracle');
  const { runDp } = require('../dump/import');
  const plan = exportPlan(p, c);
  const db = await connect(c);
  let mon;
  try {
    mon = await connect(c);
    const dirs = await db.query(`SELECT directory_path AS path FROM all_directories WHERE directory_name = :d`, { d: DIR }).catch(() => []);
    if (!dirs.length) throw new Error(`Пользователю недоступен каталог ${DIR}. Администратор базы должен выполнить: GRANT READ, WRITE ON DIRECTORY ${DIR} TO ${String(c.user).split(' ')[0]}`);
    ctx.log(`Экспорт схем ${plan.schemas.join(', ')}: задание ${plan.jobName}, файлы ${plan.file} в ${dirs[0].path} на сервере базы`);
    const r = await runDp(db, mon, plan.block, plan.jobName, ctx, 'Экспорт');
    if (r.error || r.state !== 'COMPLETED') throw new Error(r.error || `Задание завершилось в состоянии ${r.state}`);
    return { summary: { state: r.state, file: plan.file, folder: dirs[0].path, log: plan.logFile } };
  } finally {
    await db.close();
    if (mon) await mon.close();
  }
}

module.exports = { runDpExport, exportPlan };
