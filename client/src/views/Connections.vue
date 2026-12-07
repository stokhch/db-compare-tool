<template>
  <div>
    <h2 class="page">Подключения</h2>
    <div class="toolbar">
      <DxButton text="Добавить подключение" icon="add" type="default" @click="openEdit()" />
      <DxButton text="Импорт из pgpass" icon="import" styling-mode="outlined" @click="importPgpass" />
      <DxButton text="Обновить" icon="refresh" styling-mode="outlined" @click="loadConnections" />
    </div>
    <ConnMap @group="f => (filter = f)" />
    <div class="panel" style="padding:0">
      <DxDataGrid :data-source="shown" key-expr="id" :show-borders="false" :row-alternation-enabled="true"
        :column-auto-width="true" no-data-text="Подключений пока нет — добавьте первое" @row-dbl-click="e => openEdit(e.data)">
        <DxGrouping :auto-expand-all="true" />
        <DxColumn caption="Сервер" :group-index="0" :calculate-cell-value="serverGroup" />
        <DxColumn caption="СУБД" :group-index="1" :calculate-cell-value="typeTitle" />
        <DxColumn data-field="name" caption="Название" sort-order="asc" />
        <DxColumn caption="Адрес" :calculate-cell-value="addr" />
        <DxColumn data-field="user" caption="Пользователь" />
        <DxColumn data-field="schema" caption="Схема по умолчанию" />
        <DxColumn caption="Проверка" cell-template="testCell" :width="260" />
        <DxColumn caption="" cell-template="actions" :width="150" />
        <template #testCell="{ data }">
          <span v-if="tests[data.data.id]" :class="tests[data.data.id].ok ? 'ok' : 'error'" :title="tests[data.data.id].text">
            {{ tests[data.data.id].text.slice(0, 60) }}</span>
        </template>
        <template #actions="{ data }">
          <DxButton icon="video" hint="Проверить" styling-mode="text" @click="testSaved(data.data)" />
          <DxButton icon="edit" hint="Изменить" styling-mode="text" @click="openEdit(data.data)" />
          <DxButton icon="copy" hint="Дублировать" styling-mode="text" @click="openEdit({ ...data.data, id: undefined, name: data.data.name + ' (копия)' }, true)" />
          <DxButton icon="trash" hint="Удалить" styling-mode="text" @click="remove(data.data)" />
        </template>
      </DxDataGrid>
    </div>
    <p class="hint">Пароли хранятся локально в <span class="mono">data/connections.json</span> в зашифрованном виде (ключ — <span class="mono">data/.secret</span> или переменная DBCOMPARE_SECRET).<br>
      Oracle подключается без Oracle Client (Thin-режим, Oracle 12.1+). Для Oracle 11g укажите путь к Instant Client в Настройках.</p>

  </div>
</template>

<script setup>
import { computed, reactive, shallowRef } from 'vue';
import { DxDataGrid, DxColumn, DxGrouping } from 'devextreme-vue/data-grid';
import { DxButton } from 'devextreme-vue/button';
import { confirm } from 'devextreme/ui/dialog';
import ConnMap from '../components/ConnMap.vue';
import { api, safe, toast } from '../api';
import { connections, loadConnections, serverGroup, typeTitle, editConnection } from '../store';

const tests = reactive({});
// отбор по верхней карточке карты (null — показать все)
const filter = shallowRef(null);
const shown = computed(() => (filter.value ? connections.value.filter(filter.value) : connections.value));
const openEdit = (row, duplicate = false) => editConnection(row, duplicate);
const addr = r => r.type === 'oracle' && r.connectString ? r.connectString : `${r.host}:${r.port}/${r.database}`;

async function testSaved(row) {
  tests[row.id] = { ok: true, text: 'Подключение…' };
  try { const r = await api.post('/connections/test', { ...row }); tests[row.id] = { ok: true, text: `✓ ${r.version}` }; }
  catch (e) { tests[row.id] = { ok: false, text: '✗ ' + e.message }; }
}
async function importPgpass() {
  const r = await safe(() => api.post('/connections/import-pgpass', {}));
  if (r) { toast(`Добавлено: ${r.added}, уже были: ${r.skipped}`); loadConnections(); }
}
async function remove(row) {
  if (!(await confirm(`Удалить подключение «${row.name}»?`, 'Подтверждение'))) return;
  await safe(() => api.del(`/connections/${row.id}`));
  loadConnections();
}
</script>
