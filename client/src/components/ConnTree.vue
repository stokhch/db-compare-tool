<template>
  <!-- Выбор базы деревом, как на странице «Подключения» -->
  <div>
    <div class="withbtn">
      <DxButton :text="current ? `${typeTitle(current)} · ${current.name}` : 'Выберите базу в дереве'" :icon="open ? 'chevronup' : 'chevrondown'"
        styling-mode="outlined" :hint="open ? 'Свернуть дерево' : 'Развернуть дерево'" @click="open = !open" />
      <DxButton icon="edit" styling-mode="outlined" hint="Изменить подключение и пароль" :disabled="!current" @click="editConnection(current)" />
    </div>
    <ConnMap v-if="open" pick :narrow="autoClose" :only="only" :selected="selected" :selected-schema="schema" style="margin-top:8px" @pick="pick" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { DxButton } from 'devextreme-vue/button';
import ConnMap from './ConnMap.vue';
import { editConnection, connById, typeTitle } from '../store';

const props = defineProps({
  selected: String, schema: String, only: { type: String, default: '' },
  autoClose: Boolean, // в узких панелях дерево сворачивается после выбора
});
const emit = defineEmits(['pick']);
const open = ref(!(props.autoClose && props.selected));
const current = computed(() => connById(props.selected));
function pick(conn, schema) {
  emit('pick', conn, schema);
  if (props.autoClose) open.value = false;
}
</script>
