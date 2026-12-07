<template>
  <div class="withbtn">
    <DxSelectBox :data-source="source" :grouped="true" display-expr="text" value-expr="id" :value="modelValue" placeholder="Выберите базу…"
      :search-enabled="true" @value-changed="e => emit('update:modelValue', e.value)" />
    <DxButton icon="edit" styling-mode="outlined" hint="Изменить подключение и пароль" :disabled="!modelValue" @click="editConnection(connById(modelValue))" />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { DxButton } from 'devextreme-vue/button';
import { DxSelectBox } from 'devextreme-vue/select-box';
import DataSource from 'devextreme/data/data_source';
import ArrayStore from 'devextreme/data/array_store';
import { connections, serverGroup, typeTitle, editConnection, connById } from '../store';

const props = defineProps({ modelValue: String, only: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue']);
const items = computed(() => connections.value.filter(c => !props.only || c.type === props.only)
  .map(c => ({ id: c.id, text: `${c.name} — ${c.host}:${c.port}/${c.database}`, group: `${serverGroup(c)} · ${typeTitle(c)}` })));
const source = computed(() => new DataSource({ store: new ArrayStore({ data: items.value, key: 'id' }), group: 'group', paginate: false }));
</script>
