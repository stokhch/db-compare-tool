<template>
  <div class="col">
    <div class="field">
      <label>{{ label }} — подключение</label>
      <ConnTree :selected="modelValue.connId" :schema="modelValue.schema" :only="only" :auto-close="autoClose" @pick="onPick" />
    </div>
    <div class="field">
      <label>{{ label }} — схема</label>
      <DxSelectBox :items="schemas" :value="modelValue.schema" :search-enabled="true" :accept-custom-value="true"
        :disabled="!modelValue.connId" placeholder="Схема" @value-changed="e => emitVal({ schema: e.value })"
        @custom-item-creating="e => { e.customItem = e.text; }" />
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { DxSelectBox } from 'devextreme-vue/select-box';
import ConnTree from './ConnTree.vue';
import { api, safe } from '../api';

const props = defineProps({
  modelValue: { type: Object, required: true },
  label: { type: String, default: 'База' },
  only: { type: String, default: '' }, // 'oracle' | 'postgres'
  autoClose: Boolean,
});
const emit = defineEmits(['update:modelValue']);
const schemas = ref([]);

function emitVal(patch) { emit('update:modelValue', { ...props.modelValue, ...patch }); }

async function loadSchemas(id) {
  schemas.value = [];
  if (!id) return;
  const r = await safe(() => api.get(`/connections/${id}/schemas`));
  if (r) schemas.value = r;
}
function onPick(c, schema) {
  emitVal({ connId: c.id, schema, type: c.type });
}
watch(() => props.modelValue.connId, id => loadSchemas(id), { immediate: true });
</script>
