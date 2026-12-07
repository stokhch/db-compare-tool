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

import('../client/src/tree.js').then(({ byPrefix }) => {
  const g = byPrefix(['tr_pok', 'xt_b10', 'xt_b2', 'tr_razd', 'users', 'solo_x'].map(name => ({ name })));
  assert.deepStrictEqual(g.map(x => [x.prefix, x.items.map(o => o.name)]),
    [['tr', ['tr_pok', 'tr_razd']], ['xt', ['xt_b2', 'xt_b10']], ['прочие', ['solo_x', 'users']]]);
  console.log('OK: дерево по префиксам');
}).catch(e => { console.error(e); process.exit(1); });
