<template>
  <div>
    <h2 class="page">Анализ БД</h2>
    <div class="row" style="align-items:flex-start">
      <div class="panel left">
        <div class="withbtn">
          <DxTextBox v-model:value="title" placeholder="Название нового анализа" @enter-key="create" />
          <DxButton icon="add" type="default" hint="Начать анализ" @click="create" />
        </div>
        <div v-for="a in list" :key="a.name" class="item" :class="{ sel: cur && cur.name === a.name }" @click="open(a.name)">
          <b>{{ a.title }}</b><span class="hint">{{ new Date(a.changedAt).toLocaleString('ru') }}</span>
        </div>
        <div v-if="!list.length" class="hint" style="margin-top:8px">Записей пока нет</div>
      </div>
      <div class="panel right">
        <div v-if="!cur" class="hint">Выберите анализ слева или начните новый.</div>
        <template v-else>
          <div class="toolbar">
            <DxButton text="Обновить" icon="refresh" styling-mode="text" @click="open(cur.name)" />
            <a :href="`/api/analysis/${encodeURIComponent(cur.name)}/download`">скачать файл</a>
          </div>
          <iframe v-if="isHtml" class="report" sandbox="" :srcdoc="cur.text" title="Отчёт" />
          <div v-else class="md" v-html="html" />
          <textarea v-if="!isHtml" v-model="note" placeholder="Новая запись: наблюдение, запрос, вывод. SQL оформляйте блоком ```sql … ```" />
          <DxButton v-if="!isHtml" text="Добавить запись" icon="save" type="default" :disabled="!note.trim()" @click="append" />
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onActivated, ref } from 'vue';
import { DxButton } from 'devextreme-vue/button';
import { DxTextBox } from 'devextreme-vue/text-box';
import { api, safe } from '../api';
import { renderMarkdown } from '../markdown';

const list = ref([]), cur = ref(null), title = ref(''), note = ref('');
const isHtml = computed(() => !!cur.value && cur.value.name.endsWith('.html'));
const html = computed(() => (cur.value && !isHtml.value ? renderMarkdown(cur.value.text) : ''));
async function load() { list.value = (await safe(() => api.get('/analysis'))) || []; }
async function open(name) { const r = await safe(() => api.get(`/analysis/${encodeURIComponent(name)}`)); if (r) cur.value = r; }
async function create() {
  if (!title.value.trim()) return;
  const r = await safe(() => api.post('/analysis', { title: title.value }));
  if (r) { title.value = ''; await load(); open(r.name); }
}
async function append() {
  const r = await safe(() => api.post(`/analysis/${encodeURIComponent(cur.value.name)}`, { text: note.value }));
  if (r) { cur.value = r; note.value = ''; load(); }
}
onActivated(async () => { await load(); if (cur.value) open(cur.value.name); });
</script>

<style scoped>
.left { width: 300px; flex: none; }
.right { flex: 1; min-width: 0; }
.item { display: flex; flex-direction: column; padding: 6px 4px; border-bottom: 1px solid #f2f4f7; cursor: pointer; }
.item:hover { background: #eff8ff; }
.item.sel { background: #d1e9ff; }
.md :deep(table) { border-collapse: collapse; margin: 8px 0; }
.md :deep(td), .md :deep(th) { border: 1px solid #e4e7ec; padding: 3px 8px; text-align: left; }
.md :deep(pre) { background: #f9fafb; border: 1px solid #e4e7ec; border-radius: 4px; padding: 8px; overflow: auto; font-size: 12.5px; }
.md { overflow-x: auto; margin-bottom: 12px; }
.report { width: 100%; height: calc(100vh - 190px); min-height: 400px; border: 1px solid #e4e7ec; border-radius: 4px; }
textarea { display: block; width: 100%; box-sizing: border-box; height: 90px; margin-bottom: 8px; font-family: inherit; padding: 8px; border: 1px solid #d0d5dd; border-radius: 4px; resize: vertical; }
</style>
