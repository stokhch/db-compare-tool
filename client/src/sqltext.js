// Подсветка и форматирование SQL / DDL для показа кода.
import hljs from 'highlight.js/lib/core';
import sql from 'highlight.js/lib/languages/sql';
import pgsql from 'highlight.js/lib/languages/pgsql';
import { format } from 'sql-formatter';

hljs.registerLanguage('sql', sql);
hljs.registerLanguage('pgsql', pgsql);

/** HTML по строкам: многострочные комментарии и строки не разрывают разметку. */
export function highlightLines(code, dialect) {
  const html = hljs.highlight(String(code || ''), { language: dialect === 'oracle' ? 'sql' : 'pgsql', ignoreIllegals: true }).value;
  const open = [];
  return html.split('\n').map(line => {
    const start = open.join('');
    for (const [tag] of line.matchAll(/<span[^>]*>|<\/span>/g)) { if (tag === '</span>') open.pop(); else open.push(tag); }
    return start + line + '</span>'.repeat(open.length);
  });
}

const squash = s => s.replace(/\s+/g, '').toLowerCase();

/**
 * Форматирует только пробелы и переносы. Если форматтер изменил бы что-то ещё (или не смог разобрать код),
 * бросает ошибку — чтобы нельзя было сохранить искажённый текст.
 */
export function formatSql(code, dialect) {
  const language = dialect === 'oracle' ? 'plsql' : 'postgresql';
  const run = text => format(text, { language, keywordCase: 'preserve', tabWidth: 4, linesBetweenQueries: 1 });
  // тело функции PostgreSQL в $$…$$ для форматтера — строка, поэтому форматируем его отдельно
  const parts = String(code).split(/(\$[A-Za-z_]*\$)/);
  let out = code;
  if (dialect !== 'oracle' && parts.length === 5 && parts[1] === parts[3]) {
    const safe = text => { try { const r = run(text); return squash(r) === squash(text) ? r : text; } catch { return text; } };
    out = `${safe(parts[0]).trimEnd()} ${parts[1]}\n${safe(parts[2]).trim()}\n${parts[3]}${safe(parts[4])}`;
  } else out = run(code);
  if (squash(out) !== squash(code)) throw new Error('Форматирование изменило бы сам код — оставлен исходный текст');
  return out;
}
