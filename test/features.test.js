'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DBCOMPARE_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'dbc-'));
const { logCompare } = require('../server/lib/comparelog');
const { objectFilter } = require('../server/tools/health');

const file = logCompare({ id: '1', type: 'schema-compare', finishedAt: '2026-01-02T00:00:00Z', result: { findings: [
  { category: 'Таблицы', object: 't;1', status: 'error', kind: 'missing_in_target', source: '=A1', target: '', message: '' },
  { category: 'Таблицы', object: 't2', status: 'ok', kind: 'equal' }] } });
const text = fs.readFileSync(file, 'utf8').trim().split('\r\n');
assert.strictEqual(text.length, 2);
assert(text[1].includes('"t;1"') && text[1].includes("'=A1"), text[1]);
assert.strictEqual(logCompare({ type: 'health', result: {} }), null);
console.log('OK: журнал сравнений');

const has = objectFilter([{ type: 'table', name: 'Orders' }, { type: 'function', name: 'calc' }]);
for (const o of ['orders', 'orders.client_id', 'pto2.orders', 'FUNCTION calc']) assert(has(o), o);
for (const o of ['clients', 'transaction ID', 'orders_old']) assert(!has(o), o);
assert(objectFilter([])('anything') && objectFilter()('x'));
console.log('OK: отбор объектов аудита');

const { exportPlan } = require('../server/copy/dpexport');
const plan = exportPlan({ content: 'schema' }, { user: 'pto2', schema: '' }, new Date(2026, 0, 2, 3, 4, 5));
assert.strictEqual(plan.file, 'PTO2_20260102030405_%U.dmp');
assert(plan.block.includes("operation => 'EXPORT'") && plan.block.includes("'INCLUDE_ROWS', 0") && !plan.block.includes('TABLE_EXISTS_ACTION'), plan.block);
assert(exportPlan({ schemas: ['a', 'b'], content: 'data' }, { user: 'x' }).block.includes('TABLE/TABLE_DATA'));
console.log('OK: задание экспорта Data Pump');

const analysis = require('../server/lib/analysis');
const made = analysis.createAnalysis('Тяжёлые запросы / dev');
assert(/^\d{4}-\d\d-\d\d_Тяжёлые-запросы-dev\.md$/.test(made.name), made.name);
assert(analysis.appendAnalysis(made.name, 'вывод').text.includes('вывод'));
assert.strictEqual(analysis.listAnalyses()[0].title, 'Тяжёлые запросы / dev');
assert.throws(() => analysis.readAnalysis('../connections.json'));
fs.writeFileSync(path.join(analysis.DIR, '2000-01-01_report.html'), '<html><title>Отчёт</title></html>');
assert.strictEqual(analysis.listAnalyses().find(x => x.name.endsWith('.html')).title, 'Отчёт');
assert.throws(() => analysis.appendAnalysis('2000-01-01_report.html', 'x'));
console.log('OK: журнал анализов');

import('../client/src/tree.js').then(({ byPrefix }) => {
  const g = byPrefix(['tr_pok', 'xt_b10', 'xt_b2', 'tr_razd', 'users', 'solo_x'].map(name => ({ name })));
  assert.deepStrictEqual(g.map(x => [x.prefix, x.items.map(o => o.name)]),
    [['tr', ['tr_pok', 'tr_razd']], ['xt', ['xt_b2', 'xt_b10']], ['прочие', ['solo_x', 'users']]]);
  console.log('OK: дерево по префиксам');
}).catch(e => { console.error(e); process.exit(1); });
