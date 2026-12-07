'use strict';
// Форматирование PL/pgSQL через pgFormatter (https://github.com/darold/pgFormatter, лицензия PostgreSQL).
// Сам pgFormatter в репозиторий не входит: он кладётся в vendor/pgformatter при сборке релиза.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { getSettings } = require('../lib/store');
const { plsql2pgBundle } = require('../lib/proc');

const HOME = path.join(__dirname, '..', '..', 'vendor', 'pgformatter');
const squash = s => s.replace(/\s+/g, '').toLowerCase();

function perlCommand() {
  const s = getSettings();
  if (s.perlPath) return s.perlPath;
  const bundle = plsql2pgBundle(); // Perl из комплекта plsql2pg, если он есть
  return bundle ? bundle.cmd : 'perl';
}

/** Меняет только пробелы, переносы и отступы; если результат отличается чем-то ещё, бросает ошибку. */
function pgFormat(sql) {
  const script = path.join(HOME, 'pg_format');
  if (!fs.existsSync(script)) return Promise.reject(new Error('pgFormatter не найден в vendor/pgformatter'));
  const args = ['-I', path.join(HOME, 'lib'), script, '-X', '-u', '0', '-f', '0', '-U', '0', '-s', '4', '-'];
  return new Promise((resolve, reject) => {
    const proc = spawn(perlCommand(), args, { windowsHide: true, timeout: 30000, env: { ...process.env, PERL5LIB: '' } });
    const out = [], err = [];
    proc.stdout.on('data', d => out.push(d));
    proc.stderr.on('data', d => err.push(d));
    proc.on('error', e => reject(new Error(e.code === 'ENOENT' ? 'Не найден Perl: укажите путь в Настройках' : e.message)));
    proc.on('close', code => {
      const text = Buffer.concat(out).toString('utf8');
      if (code !== 0) return reject(new Error(`pgFormatter: ${Buffer.concat(err).toString('utf8').slice(0, 300) || `код ${code}`}`));
      if (squash(text) !== squash(sql)) return reject(new Error('pgFormatter изменил бы сам код'));
      resolve(text);
    });
    proc.stdin.on('error', () => { /* процесс не запустился — ошибка придёт выше */ });
    proc.stdin.end(sql, 'utf8');
  });
}

module.exports = { pgFormat };
