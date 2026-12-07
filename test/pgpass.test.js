'use strict';
const assert = require('assert');
const { parsePgpass } = require('../server/lib/pgpass');

const rows = parsePgpass('\uFEFF# comment\r\nlocalhost:5432:*:u1:pa\\:ss\\\\\r\nh:6432:db:u2:p:with:colons\r\n*:*:*:u3:x\r\nbad line\r\n');
assert.deepStrictEqual(rows, [
  { host: 'localhost', port: 5432, database: 'postgres', user: 'u1', password: 'pa:ss\\' },
  { host: 'h', port: 6432, database: 'db', user: 'u2', password: 'p:with:colons' },
]);
console.log('OK: разбор pgpass');
