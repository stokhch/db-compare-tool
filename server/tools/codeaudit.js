'use strict';
// Аудит кода PostgreSQL по всей схеме или базе: функции с ошибками (plpgsql_check),
// SECURITY DEFINER без закреплённого search_path, вызовы из кода серверной части.
const fs = require('fs');
const path = require('path');
const { plpgsqlCheck } = require('../compare/pgcheck');

const SOURCE_RE = /\.(m?[jt]s|cjs)$/i;

/** Имена вида «схема.объект» из исходников серверной части → Map(имя в нижнем регистре → файлы). */
function scanCalls(dir) {
  const calls = new Map();
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) { if (!['node_modules', '.git', 'test'].includes(e.name)) walk(full); continue; }
      if (!SOURCE_RE.test(e.name)) continue;
      const file = path.relative(dir, full).replace(/\\/g, '/');
      const text = fs.readFileSync(full, 'utf8').replace(/"/g, '');
      for (const m of text.matchAll(/(?=\b([a-z_][a-z0-9_$]*\.[a-z_][a-z0-9_$]*))\b[a-z_][a-z0-9_$]*/gi)) {
        const key = m[1].toLowerCase();
        if (!calls.has(key)) calls.set(key, new Set());
        calls.get(key).add(file);
      }
    }
  };
  walk(dir);
  return calls;
}

/** Пользовательские схемы базы (без системных и схем расширений). */
async function userSchemas(db) {
  const rows = await db.query(`
    SELECT n.nspname AS s FROM pg_namespace n
    WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_namespace'::regclass AND d.objid = n.oid AND d.deptype = 'e')
    ORDER BY 1`);
  return rows.map(r => r.s);
}

/** Сообщения plpgsql_check → по одной находке на функцию. */
function summarizeCode(messages, calls) {
  const byFn = new Map();
  for (const m of messages) {
    if (m.level !== 'error') continue;
    if (!byFn.has(m.function)) byFn.set(m.function, { trigger: !!m.trigger, schema: m.schema, errors: new Map() });
    byFn.get(m.function).errors.set(`${m.line}|${m.message}`, m);
  }
  const out = [];
  for (const [sig, f] of byFn) {
    const [first, ...rest] = [...f.errors.values()];
    // regprocedure опускает схему, если она есть в search_path
    const bare = sig.replace(/\(.*$/, '').replace(/"/g, '');
    const prefix = f.schema && !bare.includes('.') ? `${f.schema}.` : '';
    const name = (prefix + bare).toLowerCase();
    const files = [...((calls && calls.get(name)) || [])].sort();
    const group = files.length ? 'P1: сломанные функции, вызываемые из серверной части'
      : f.trigger ? 'P2: сломанные триггерные функции' : (calls ? 'P3: прочие функции с ошибками' : 'Функции с ошибками');
    let text = first.message + (first.line ? ` (строка ${first.line})` : '') + (rest.length ? `; ещё ошибок: ${rest.length}` : '');
    if (files.length) text += `. Вызывается: ${files.slice(0, 3).join(', ')}${files.length > 3 ? ` и ещё ${files.length - 3}` : ''}`;
    out.push({ group, level: files.length || f.trigger || !calls ? 'error' : 'warning', object: prefix + sig, text, sql: null });
  }
  return out;
}

async function auditCode(db, schemas, { controllersDir, searchPath, ctx } = {}) {
  let calls = null;
  if (controllersDir) {
    if (!fs.existsSync(controllersDir)) throw new Error(`Папка серверной части не найдена: ${controllersDir}`);
    calls = scanCalls(controllersDir);
    if (!calls.size && ctx) ctx.log(`В ${controllersDir} не найдено имён вида «схема.функция»`, 'warning');
  }
  if (ctx) ctx.progress(0, 0, 'Проверка кода функций (plpgsql_check)…');
  const check = await plpgsqlCheck(db, schemas, { searchPath });
  if (ctx) ctx.log(check.available ? `plpgsql_check: проверено ${check.checked}` : check.note, check.available ? 'info' : 'warning');
  const findings = summarizeCode(check.messages, calls);
  const skipped = check.messages.filter(m => /^Проверка не выполнена/.test(m.message));
  for (const m of skipped) findings.push({ group: 'Не проверено', level: 'info', object: m.function, text: m.message, sql: null });
  if (!check.available) findings.push({ group: 'Не проверено', level: 'warning', object: 'код функций', text: check.note, sql: null });

  const definers = await db.query(`
    SELECT CASE WHEN pg_function_is_visible(p.oid) THEN quote_ident(n.nspname) || '.' ELSE '' END || p.oid::regprocedure::text AS sig FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = ANY($1::text[]) AND p.prosecdef
      AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}'::text[])) c WHERE c LIKE 'search_path=%')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
    ORDER BY 1`, [schemas]);
  for (const d of definers) findings.push({ group: 'P2: SECURITY DEFINER без search_path', level: 'warning', object: d.sig,
    text: 'Выполняется с правами владельца, а search_path берётся у вызывающего. Задайте SET search_path после проверки, какие схемы функция использует', sql: null });
  return findings;
}

module.exports = { auditCode, summarizeCode, scanCalls, userSchemas };
