<template>
  <div v-if="script" class="toolbar" style="margin-bottom:6px">
    <DxButton :text="`Скрипт исправлений (${count})`" icon="code" styling-mode="outlined" @click="show = !show" />
    <span class="hint">Проверьте скрипт перед выполнением: удаление индексов и изменения структуры лучше делать в нерабочее время.</span>
  </div>
  <CodeView v-if="show && script" :code="script" name="fix_script" />
</template>

<script setup>
import { computed, ref } from 'vue';
import { DxButton } from 'devextreme-vue/button';
import CodeView from './CodeView.vue';

const props = defineProps({ items: Array });
const show = ref(false);
const withSql = computed(() => (props.items || []).filter(x => x.sql));
const count = computed(() => withSql.value.length);
const script = computed(() => withSql.value.map(x => `-- ${(x.text || '').split('\n')[0].slice(0, 150)}\n${x.sql.trim().endsWith(';') ? x.sql.trim() : x.sql.trim() + ';'}`).join('\n\n'));
</script>
