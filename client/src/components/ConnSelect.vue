<template>
  <ConnTree :selected="modelValue" :only="only" :auto-close="autoClose" @pick="c => emit('update:modelValue', c.id)" />
</template>

<script setup>
import ConnTree from './ConnTree.vue';

defineProps({ modelValue: String, only: { type: String, default: '' }, autoClose: Boolean });
const emit = defineEmits(['update:modelValue']);
</script>
