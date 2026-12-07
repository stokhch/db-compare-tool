<template>
  <!-- Карта подключений: четыре группы → базы данных → схемы -->
  <div class="map" :class="{ picking: pick, narrow }">
    <div v-for="g in groups" :key="g.key" class="column">
      <div class="top" :class="[g.key, g.type, { empty: !g.databases.length, chosen: chosen === g.key }]" role="button" :aria-pressed="chosen === g.key"
        :title="chosen === g.key ? 'Щёлкните ещё раз, чтобы показать всё' : 'Показать только эту группу'" @click="choose(g.key)">
        <b>{{ g.title }}</b>
        <span>баз: {{ g.databases.length }}</span>
      </div>
      <ul v-if="g.databases.length && (!chosen || chosen === g.key)" class="tree">
        <li v-for="d in g.databases" :key="d.key">
          <div class="node db">
            <b>{{ d.name }}</b><span v-if="g.showHost">{{ d.host }}</span>
            <a href="#" :title="'Прочитать все схемы с сервера'" @click.prevent="loadSchemas(d)">{{ loading[d.key] ? '…' : 'все схемы' }}</a>
          </div>
          <div v-if="errors[d.key]" class="error small">{{ errors[d.key] }}</div>
          <ul class="tree">
            <li v-for="s in d.schemas" :key="s.name">
              <div class="node schema" :class="{ other: !s.conns.length && !pick, sel: pick && s.conns.some(c => c.id === selected) && (!selectedSchema || selectedSchema === s.name) }" :title="pick ? 'Выбрать' : s.conns.length ? 'Изменить подключение' : 'Схема есть на сервере, отдельного подключения нет'"
                @click="click(d, s)">
                <b>{{ s.name }}</b><span v-for="c in s.conns" :key="c.id" :class="{ who: pick && c.id === selected }" @click.stop="click(d, s, c)">{{ c.user }}</span>
              </div>
            </li>
          </ul>
        </li>
      </ul>
      <p v-else-if="!g.databases.length" class="hint">Подключений нет</p>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { api } from '../api';
import { connections, editConnection } from '../store';
import { byName } from '../tree';

const props = defineProps({
  pick: Boolean,                       // выбор базы вместо редактирования
  narrow: Boolean,                     // узкая боковая панель: колонки переносятся
  selected: String,                    // id выбранного подключения
  selectedSchema: String,
  only: { type: String, default: '' }, // 'oracle' | 'postgres'
});
const emit = defineEmits(['pick', 'group']);
// выбранная верхняя карточка; повторный щелчок снимает выбор
const chosen = ref(null);
function choose(key) {
  chosen.value = chosen.value === key ? null : key;
  emit('group', chosen.value && (c => groupOf(c) === chosen.value));
}
const groupOf = c => GROUPS.find(g => g.type === c.type && g.local === isLocal(c)).key;
function click(d, s, c = s.conns[0]) {
  if (props.pick) emit('pick', c || d.conns[0], s.name);
  else if (c) editConnection(c);
}
const GROUPS = [
  { key: 'dev-oracle', title: 'DEV · Oracle', type: 'oracle', local: false },
  { key: 'dev-postgres', title: 'DEV · PostgreSQL', type: 'postgres', local: false },
  { key: 'local-oracle', title: 'Локальный Oracle', type: 'oracle', local: true },
  { key: 'local-postgres', title: 'Локальный PostgreSQL', type: 'postgres', local: true },
];
const isLocal = c => /^(localhost|127\.0\.0\.1|::1)$/i.test(c.host);
const loaded = reactive({}), loading = reactive({}), errors = reactive({});

const groups = computed(() => GROUPS.filter(g => !props.only || g.type === props.only).map(g => {
  const list = connections.value.filter(c => c.type === g.type && isLocal(c) === g.local);
  const dbs = new Map();
  for (const c of list) {
    const name = c.database || c.connectString || '?';
    const key = `${g.key}|${c.host}:${c.port}/${name}`;
    if (!dbs.has(key)) dbs.set(key, { key, name, host: c.host, conns: [], schemas: new Map() });
    const d = dbs.get(key);
    d.conns.push(c);
    // схема по умолчанию; если не задана — как пользователь (Oracle) или public (PostgreSQL)
    const schema = c.schema || (c.type === 'oracle' ? c.user.split(' ')[0].toUpperCase() : 'public');
    if (!d.schemas.has(schema)) d.schemas.set(schema, []);
    d.schemas.get(schema).push(c);
  }
  const databases = [...dbs.values()].sort((a, b) => byName(a.name, b.name)).map(d => {
    const names = new Set([...d.schemas.keys(), ...(loaded[d.key] || [])]);
    return { ...d, schemas: [...names].sort(byName).map(name => ({ name, conns: d.schemas.get(name) || [] })) };
  });
  return { ...g, databases, showHost: new Set(databases.map(d => d.host)).size > 1 };
}));

async function loadSchemas(d) {
  loading[d.key] = true; errors[d.key] = '';
  try { loaded[d.key] = await api.get(`/connections/${d.conns[0].id}/schemas`); }
  catch (e) { errors[d.key] = e.message.split('\n')[0]; }
  loading[d.key] = false;
}
</script>

<style scoped>
.node.schema.sel { background: #d1e9ff; border-color: #2e75d6; }
.node span.who { color: #1d4ed8; font-weight: 600; }
.map.picking { grid-template-columns: repeat(4, minmax(0, 210px)); gap: 6px; font-size: 12.5px; }
.map { display: grid; grid-template-columns: repeat(4, minmax(0, calc((100% - 42px) * .1875))); gap: 14px; margin-bottom: 14px; align-items: start; }
.top { border: 1px solid #d0d5dd; border-top: 4px solid #2e75d6; border-radius: 8px; background: #fff; padding: 10px 12px; display: flex; flex-direction: column; }
.top.oracle { border-top-color: #d64541; }
.top.local-postgres { border-top-color: #16a34a; background: #f0fdf4; }
.top.local-oracle { border-top-color: #f97316; background: #fff7ed; }
.top.dev-oracle { border-top-color: #dc2626; background: #fef2f2; }
.top.dev-postgres { border-top-color: #2563eb; background: #eff6ff; }
.top { cursor: pointer; }
.top.empty { opacity: .6; }
.top.chosen { background: #d1e9ff; border-color: #2e75d6; opacity: 1; }
.top.local-postgres.chosen { background: #bbf7d0; border-color: #16a34a; }
.top.local-oracle.chosen { background: #fed7aa; border-color: #f97316; }
.top.dev-oracle.chosen { background: #fecaca; border-color: #dc2626; }
.top.dev-postgres.chosen { background: #bfdbfe; border-color: #2563eb; }
.top span, .node span, .node a { font-size: 12px; color: #667085; }
.tree { list-style: none; margin: 0; padding: 0 0 0 14px; }
.tree li { position: relative; padding: 10px 0 0 22px; }
/* вертикальный ствол, горизонтальная ветка и наконечник стрелки */
.tree li::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; border-left: 1.5px solid #98a2b3; }
.tree li:last-child::before { bottom: auto; height: 27px; }
.tree li > .node::before { content: ''; position: absolute; left: 0; top: 27px; width: 16px; border-top: 1.5px solid #98a2b3; }
.tree li > .node::after { content: ''; position: absolute; left: 15px; top: 23px; border: 4.5px solid transparent; border-left-color: #667085; }
.node { display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: baseline; border: 1px solid #e4e7ec; border-radius: 6px; padding: 6px 10px; background: #fff; min-height: 34px; box-sizing: border-box; word-break: break-word; }
.node.db { background: #f2f4f7; }
.node.db a { margin-left: auto; }
.node.schema { cursor: pointer; }
.node.schema:hover { background: #eff8ff; }
.node.schema.other { cursor: default; border-style: dashed; }
.small { font-size: 12px; padding: 2px 0; }
@media (max-width: 1100px) { .map { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.top { padding: 8px 10px; }
.node { padding: 5px 8px; }
.tree { padding-left: 8px; }
.tree li { padding-left: 20px; }
/* при выборе базы все четыре дерева стоят в один ряд, даже в половине экрана */
.picking .top { padding: 5px 6px; line-height: 1.25; }
.picking .tree { padding-left: 2px; }
.picking .tree li { padding-left: 11px; padding-top: 6px; }
.picking .tree li::before, .picking .tree li:last-child::before { top: 0; }
.picking .tree li:last-child::before { height: 20px; }
.picking .tree li > .node::before { top: 20px; width: 7px; }
.picking .tree li > .node::after { top: 16.5px; left: 6px; border-width: 3.5px; }
.picking .node { padding: 3px 5px; min-height: 28px; gap: 0 5px; overflow-wrap: anywhere; }
.picking .node span, .picking .node a { font-size: 11px; }
.map.picking.narrow { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
</style>
