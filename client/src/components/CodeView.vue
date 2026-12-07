<template>
  <div>
    <div class="toolbar">
      <DxButton :text="formatted ? 'Исходный вид' : 'Форматировать'" icon="indent" styling-mode="outlined" :disabled="!code" @click="toggle" />
      <DxButton text="Сохранить в файл" icon="save" styling-mode="outlined" :disabled="!code" @click="save" />
      <DxButton text="Копировать" icon="copy" styling-mode="text" :disabled="!code" @click="copy" />
      <DxButton text="Открыть в SQL-консоли" icon="activefolder" styling-mode="text" :disabled="!code" @click="toConsole" />
    </div>
    <pre class="code"><template v-for="(l, i) in html" :key="i"><span class="ln">{{ String(i + 1).padStart(4) }}</span><span :class="{ errline: !formatted && errLines && errLines.has(i + 1) }" v-html="l" />
</template></pre>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { DxButton } from 'devextreme-vue/button';
import { highlightLines, formatSql } from '../sqltext';
import { api, toast } from '../api';

const props = defineProps({
  code: String,
  dialect: { type: String, default: 'postgres' }, // 'oracle' | 'postgres'
  name: { type: String, default: 'script' },       // имя файла при сохранении
  errLines: { type: Set, default: null },
});
const router = useRouter();
const formatted = ref(null);
watch(() => props.code, () => { formatted.value = null; });
const text = computed(() => formatted.value ?? props.code ?? '');
const html = computed(() => highlightLines(text.value, props.dialect));

async function toggle() {
  if (formatted.value) { formatted.value = null; return; }
  // для PostgreSQL сначала pgFormatter (он понимает PL/pgSQL), встроенный форматтер — запасной
  if (props.dialect !== 'oracle') {
    const code = props.code;
    try {
      const r = await api.post('/format', { sql: code });
      if (code === props.code) formatted.value = r.text;
      return;
    } catch (e) { console.warn(e.message); }
  }
  try { formatted.value = formatSql(props.code, props.dialect); } catch (e) { toast(e.message.split('\n')[0], 'warning'); }
}
function save() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text.value], { type: 'application/sql;charset=utf-8' }));
  a.download = `${props.name.replace(/[\\/:*?"<>|]+/g, '_')}.sql`;
  a.click();
  URL.revokeObjectURL(a.href);
}
async function copy() { await navigator.clipboard.writeText(text.value).catch(() => {}); toast('Скопировано'); }
function toConsole() { localStorage.setItem('dbcompare.sql.pending', text.value); router.push('/sql'); }
</script>

<style>
.code .hljs-keyword, .code .hljs-meta { color: #0550ae; font-weight: 600; }
.code .hljs-type, .code .hljs-built_in { color: #7c3aed; }
.code .hljs-string { color: #067647; }
.code .hljs-comment { color: #8a94a6; font-style: italic; }
.code .hljs-number, .code .hljs-literal { color: #b54708; }
.code .hljs-title { color: #a21caf; }
.code { background: #f9fafb; border: 1px solid #e4e7ec; border-radius: 4px; padding: 8px; font-size: 12.5px; max-height: 600px; overflow: auto; }
.code .ln { color: #98a2b3; user-select: none; margin-right: 10px; }
.code .errline { background: #fee4e2; }
</style>
