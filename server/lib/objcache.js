'use strict';
// Кеш списка объектов схемы (data/cache): повторное открытие дерева не обращается к базе.
// Обновляется по запросу (refresh) и сам — если у подключения изменились адрес или пользователь.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DATA_DIR, getConnection } = require('./store');

const DIR = path.join(DATA_DIR, 'cache');
const fileFor = (c, schema) => path.join(DIR, 'objects-' + crypto.createHash('sha1')
  .update(JSON.stringify([c.id, c.type, c.host, c.port, c.database, c.connectString, c.user, schema])).digest('hex') + '.json');

async function cachedObjects(connId, schema, refresh, load) {
  const file = fileFor(getConnection(connId), schema);
  if (!refresh) {
    try { return { ...JSON.parse(fs.readFileSync(file, 'utf8')), cached: true }; } catch { /* кеша нет или он повреждён */ }
  }
  const data = { ...(await load()), loadedAt: new Date().toISOString() };
  try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(file, JSON.stringify(data), 'utf8'); }
  catch (e) { console.error('Не удалось сохранить кеш объектов', e.message); }
  return { ...data, cached: false };
}

module.exports = { cachedObjects };
