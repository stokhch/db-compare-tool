<template>
  <div>
    <h2 class="page">Экспорт дампа</h2>
    <div class="panel">
      <div class="row">
        <div class="col">
          <div class="field"><label>База</label><ConnSelect v-model="connId" @update:model-value="loadSchemas" /></div>
          <div class="field"><label>Схемы {{ isOra ? '' : '(пусто — вся база)' }}</label><DxTagBox v-model:value="picked" :items="schemas" :search-enabled="true" /></div>
          <div class="field"><label>Содержимое</label>
            <DxRadioGroup v-model:value="content" layout="horizontal" value-expr="v" display-expr="t" :items="[{ v: 'all', t: 'всё' }, { v: 'schema', t: 'только структура' }, { v: 'data', t: 'только данные' }]" />
          </div>
        </div>
      </div>
      <p v-if="isOra" class="hint">Экспорт Data Pump выполняет сам сервер базы: файлы и журнал появятся в его каталоге DATA_PUMP_DIR, на этот компьютер они не копируются.</p>
      <div class="toolbar">
        <DxButton text="Снять дамп" icon="export" type="default" :disabled="!connId" @click="run" />
      </div>
      <div v-if="done" class="ok">Готово: {{ done.file }} в папке {{ done.folder }} на сервере базы, журнал {{ done.log }}</div>
      <details v-if="isOra">
        <summary class="hint">Команда expdp для запуска вручную (пароль она спросит сама)</summary>
        <pre class="cmd">{{ command }}</pre>
      </details>
    </div>
    <JobPanel v-if="jobId" :job-id="jobId" :report="false" @done="onDone" />
    <div class="panel">
      <h3 style="margin-top:0">Файлы дампов PostgreSQL</h3>
      <DxDataGrid :data-source="dumps" :show-borders="true" no-data-text="Дампов нет">
        <DxColumn data-field="name" caption="Файл" />
        <DxColumn data-field="size" caption="Размер" :calculate-display-value="r => fmtSize(r.size)" :width="110" />
        <DxColumn data-field="mtime" caption="Создан" data-type="datetime" :width="170" sort-order="desc" />
        <DxColumn caption="" cell-template="dl" :width="90" />
        <template #dl="{ data }"><a :href="`/api/dumps/${encodeURIComponent(data.data.name)}`">скачать</a></template>
      </DxDataGrid>
    </div>
  </div>
</template>

<script setup>
import { computed, onActivated, ref } from 'vue';
import { DxButton } from 'devextreme-vue/button';
import { DxTagBox } from 'devextreme-vue/tag-box';
import { DxRadioGroup } from 'devextreme-vue/radio-group';
import { DxDataGrid, DxColumn } from 'devextreme-vue/data-grid';
import ConnSelect from '../components/ConnSelect.vue';
import JobPanel from '../components/JobPanel.vue';
import { api, safe, fmtSize } from '../api';
import { connections } from '../store';

const connId = ref(null), schemas = ref([]), picked = ref([]), content = ref('all'), jobId = ref(null), dumps = ref([]);
const conn = computed(() => connections.value.find(c => c.id === connId.value));
const isOra = computed(() => conn.value?.type === 'oracle');
const command = computed(() => {
  const c = conn.value;
  if (!c) return '';
  const names = picked.value.length ? picked.value : [c.schema || c.user.split(' ')[0].toUpperCase()];
  const part = { all: '', schema: ' content=metadata_only', data: ' content=data_only' }[content.value];
  const dsn = c.connectString || `${c.host}:${c.port}/${c.database}`;
  const file = names[0].toLowerCase();
  return `expdp ${c.user.split(' ')[0]}@"${dsn}" schemas=${names.join(',')} directory=DATA_PUMP_DIR dumpfile=${file}_%U.dmp logfile=${file}_exp.log${part}`;
});
async function loadSchemas(id) {
  picked.value = []; done.value = null; jobId.value = null;
  schemas.value = id ? (await safe(() => api.get(`/connections/${id}/schemas`))) || [] : [];
}
async function loadDumps() { dumps.value = (await safe(() => api.get('/dumps'))) || []; }
const done = ref(null);
function onDone(j) {
  done.value = j.type === 'datapump-export' && j.status === 'done' ? j.result.summary : null;
  loadDumps();
}
async function run() {
  done.value = null;
  const j = await safe(() => (isOra.value
    ? api.post('/jobs/datapump-export', { connId: connId.value, schemas: [...picked.value], content: content.value })
    : api.post('/jobs/pgdump', { mode: 'dump_only', sourceId: connId.value, schemas: [...picked.value], content: content.value })));
  if (j) jobId.value = j.id;
}
onActivated(loadDumps);
</script>
