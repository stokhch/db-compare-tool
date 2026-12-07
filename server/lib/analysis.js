'use strict';
// Журнал анализов базы: по одному файлу на анализ в data/analysis.
// Markdown дополняется записями из интерфейса, HTML (готовый отчёт) только показывается.
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('./store');

const DIR = path.join(DATA_DIR, 'analysis');
const pad = n => String(n).padStart(2, '0');
const day = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const time = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

function fileOf(name) {
  const f = path.join(DIR, path.basename(String(name)));
  if (!/\.(md|html)$/.test(f) || !fs.existsSync(f)) throw new Error('Анализ не найден');
  return f;
}

function listAnalyses() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter(f => /\.(md|html)$/.test(f)).map(name => {
    const f = path.join(DIR, name);
    const text = fs.readFileSync(f, 'utf8');
    const first = name.endsWith('.html') ? (text.match(/<title>([^<]*)<\/title>/i) || [])[1] || '' : text.split('\n')[0];
    return { name, title: first.replace(/^#\s*/, '').trim() || name, changedAt: fs.statSync(f).mtime.toISOString() };
  }).sort((a, b) => b.name.localeCompare(a.name));
}

const readAnalysis = name => ({ name: path.basename(name), text: fs.readFileSync(fileOf(name), 'utf8') });

function createAnalysis(title, now = new Date()) {
  const t = String(title || '').replace(/\s+/g, ' ').trim();
  if (!t) throw new Error('Укажите название анализа');
  const slug = t.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'analysis';
  fs.mkdirSync(DIR, { recursive: true });
  let name = `${day(now)}_${slug}.md`;
  for (let i = 2; fs.existsSync(path.join(DIR, name)); i++) name = `${day(now)}_${slug}-${i}.md`;
  fs.writeFileSync(path.join(DIR, name), `# ${t}\n\nНачат ${time(now)}\n`, { encoding: 'utf8', flag: 'wx' });
  return { name };
}

/** Дописывает запись с отметкой времени; ранее записанное не меняется. */
function appendAnalysis(name, text, now = new Date()) {
  if (String(name).endsWith('.html')) throw new Error('HTML-отчёт не дописывается');
  const body = String(text || '').trim();
  if (!body) throw new Error('Пустая запись');
  fs.appendFileSync(fileOf(name), `\n---\n\n**${time(now)}**\n\n${body}\n`, 'utf8');
  return readAnalysis(name);
}

module.exports = { listAnalyses, readAnalysis, createAnalysis, appendAnalysis, DIR };
