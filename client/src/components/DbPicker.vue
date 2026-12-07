<template>
  <div class="col">
    <div class="field">
      <label>{{ label }} — подключение</label>
      <div class="withbtn">
        <DxSelectBox :data-source="source" :grouped="true" display-expr="text" value-expr="id" :value="modelValue.connId"
          placeholder="Выберите базу…" :search-enabled="true" @value-changed="onConn" />
        <DxButton icon="edit" styling-mode="outlined" hint="Изменить подключение и пароль" :disabled="!modelValue.connId" @click="editConnection(connById(modelValue.connId))" />
      </div>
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
import { computed, ref, watch } from 'vue';
import { DxButton } from 'devextreme-vue/button';
import { DxSelectBox } from 'devextreme-vue/select-box';
import { api, safe } from '../api';
import DataSource from 'devextreme/data/data_source';
import ArrayStore from 'devextreme/data/array_store';
import { connections, serverGroup, typeTitle, editConnection, connById } from '../store';

const props = defineProps({
  modelValue: { type: Object, required: true },
  label: { type: String, default: 'База' },
  only: { type: String, default: '' }, // 'oracle' | 'postgres'
});
const emit = defineEmits(['update:modelValue']);
const schemas = ref([]);
const items = computed(() => connections.value
  .filter(c => !props.only || c.type === props.only)
  .map(c => ({ id: c.id, text: `${c.type === 'oracle' ? '🟥 Oracle' : '🟦 PG'} · ${c.name}`, schema: c.schema, type: c.type, group: `${serverGroup(c)} · ${typeTitle(c)}` })));
const source = computed(() => new DataSource({ store: new ArrayStore({ data: items.value, key: 'id' }), group: 'group', paginate: false }));

function emitVal(patch) { emit('update:modelValue', { ...props.modelValue, ...patch }); }

async function loadSchemas(id) {
  schemas.value = [];
  if (!id) return;
  const r = await safe(() => api.get(`/connections/${id}/schemas`));
  if (r) schemas.value = r;
}
function onConn(e) {
  if (e.value === props.modelValue.connId) return;
  const c = items.value.find(x => x.id === e.value);
  const def = c ? (c.schema || '') : '';
  emitVal({ connId: e.value, schema: c && c.type === 'oracle' ? def.toUpperCase() : def, type: c && c.type });
}
watch(() => props.modelValue.connId, id => loadSchemas(id), { immediate: true });
</script>
