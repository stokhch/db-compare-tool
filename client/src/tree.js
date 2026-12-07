// Дерево объектов: типы в смысловом порядке, внутри типа — группы по префиксу имени.
export const TYPE_ORDER = ['table', 'view', 'mview', 'sequence', 'type', 'package', 'function', 'procedure', 'trigger'];
export const typeRank = t => { const i = TYPE_ORDER.indexOf(t); return i < 0 ? TYPE_ORDER.length : i; };

const collator = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });
export const byName = (a, b) => collator.compare(a, b);

export const OTHER = 'прочие';
const prefixOf = name => { const m = /^([^_$.]+)[_$.]/.exec(name); return m ? m[1].toLowerCase() : null; };

/** Префикс общий, если с него начинаются хотя бы два имени. Возвращает функцию имя → группа. */
export function prefixGroups(names) {
  const count = new Map();
  for (const n of names) { const p = prefixOf(n); if (p) count.set(p, (count.get(p) || 0) + 1); }
  return n => { const p = prefixOf(n); return p && count.get(p) > 1 ? p : OTHER; };
}

/** [{ prefix, items }] — по алфавиту, «прочие» в конце. */
export function byPrefix(items) {
  const group = prefixGroups(items.map(o => o.name));
  const map = new Map();
  for (const o of items) { const p = group(o.name); if (!map.has(p)) map.set(p, []); map.get(p).push(o); }
  return [...map].sort(([a], [b]) => (a === OTHER) - (b === OTHER) || byName(a, b))
    .map(([prefix, list]) => ({ prefix, items: list.sort((a, b) => byName(a.name, b.name)) }));
}
