<template>
  <DxPopup v-model:visible="popup" :title="form.id ? 'Изменить подключение' : 'Новое подключение'" :width="560" height="auto" :show-close-button="true">
    <div>
      <div class="field"><label>Название</label><DxTextBox v-model:value="form.name" placeholder="Например: Прод Oracle" /></div>
      <div class="field"><label>СУБД</label>
        <DxRadioGroup v-model:value="form.type" :items="types" value-expr="v" display-expr="t" layout="horizontal" @value-changed="onType" />
      </div>
      <div class="row">
        <div class="field" style="flex:3"><label>Хост</label><DxTextBox v-model:value="form.host" /></div>
        <div class="field" style="flex:1"><label>Порт</label><DxNumberBox v-model:value="form.port" :min="1" :max="65535" /></div>
      </div>
      <template v-if="form.type === 'oracle'">
        <div class="row">
          <div class="field" style="flex:1"><label>Тип идентификатора</label>
            <DxSelectBox v-model:value="form.oracleConnectMode" :items="[{ v: 'service', t: 'Service name' }, { v: 'sid', t: 'SID' }]" value-expr="v" display-expr="t" />
          </div>
          <div class="field" style="flex:2"><label>{{ form.oracleConnectMode === 'sid' ? 'SID' : 'Service name' }}</label><DxTextBox v-model:value="form.database" placeholder="ORCLPDB1" /></div>
        </div>
        <div class="field"><label>Или полная строка подключения (EZConnect / TNS-дескриптор) — необязательно</label>
          <DxTextBox v-model:value="form.connectString" placeholder="host:1521/service или (DESCRIPTION=…)" /></div>
      </template>
      <div v-else class="field"><label>База данных</label><DxTextBox v-model:value="form.database" placeholder="postgres" /></div>
      <div class="row">
        <div class="field" style="flex:1"><label>Пользователь{{ form.type === 'oracle' ? ' (можно «sys as sysdba»)' : '' }}</label><DxTextBox v-model:value="form.user" /></div>
        <div class="field" style="flex:1"><label>Пароль</label>
          <DxTextBox v-model:value="form.password" mode="password" :placeholder="form.hasPassword ? 'не менять' : ''" /></div>
      </div>
      <div class="row">
        <div class="field" style="flex:1"><label>Схема по умолчанию</label><DxTextBox v-model:value="form.schema" :placeholder="form.type === 'oracle' ? 'как пользователь' : 'public'" /></div>
        <div v-if="form.type === 'postgres'" class="field" style="flex:1;padding-top:22px"><DxCheckBox v-model:value="form.ssl" text="SSL" /></div>
      </div>
      <div v-if="testResult" :class="testResult.ok ? 'ok' : 'error'" style="margin:6px 0 10px;word-break:break-word;white-space:pre-wrap">{{ testResult.text }}</div>
      <div class="toolbar" style="justify-content:flex-end;margin:8px 0 0">
        <DxButton text="Проверить" icon="video" styling-mode="outlined" :disabled="testing" @click="testForm" />
        <DxButton text="Сохранить" type="default" icon="save" @click="save" />
      </div>
    </div>
  </DxPopup>
</template>

<script setup>
// Окно «добавить / изменить подключение»: одно на всё приложение, открывается через editConnection()
import { reactive, ref, watch } from 'vue';
import { DxButton } from 'devextreme-vue/button';
import { DxPopup } from 'devextreme-vue/popup';
import { DxTextBox } from 'devextreme-vue/text-box';
import { DxNumberBox } from 'devextreme-vue/number-box';
import { DxSelectBox } from 'devextreme-vue/select-box';
import { DxRadioGroup } from 'devextreme-vue/radio-group';
import { DxCheckBox } from 'devextreme-vue/check-box';
import { api, safe, toast, fmtMs } from '../api';
import { loadConnections, editRequest } from '../store';

const types = [{ v: 'oracle', t: 'Oracle' }, { v: 'postgres', t: 'PostgreSQL' }];
const popup = ref(false);
const testing = ref(false);
const testResult = ref(null);
const empty = () => ({ id: undefined, name: '', type: 'postgres', host: 'localhost', port: 5432, database: '', oracleConnectMode: 'service', connectString: '', user: '', password: '', schema: '', ssl: false, hasPassword: false });
const form = reactive(empty());

function open(row, duplicate = false) {
  Object.assign(form, empty(), row || {}, { password: '' });
  if (duplicate) form.hasPassword = false;
  testResult.value = null;
  popup.value = true;
}
function onType(e) {
  if (e.value === 'oracle' && form.port === 5432) form.port = 1521;
  if (e.value === 'postgres' && form.port === 1521) form.port = 5432;
}
async function testForm() {
  testing.value = true; testResult.value = { ok: true, text: 'Подключение…' };
  try {
    const r = await api.post('/connections/test', { ...form });
    testResult.value = { ok: true, text: `✓ ${r.version} (${fmtMs(r.ms)})` };
  } catch (e) { testResult.value = { ok: false, text: '✗ ' + e.message }; }
  testing.value = false;
}
async function save() {
  if (!form.host || !form.user) return toast('Укажите хост и пользователя', 'warning');
  const r = await safe(() => (form.id ? api.put(`/connections/${form.id}`, form) : api.post('/connections', form)));
  if (r) { popup.value = false; toast('Сохранено'); loadConnections(); }
}
watch(editRequest, r => { if (r) open(r.row, r.duplicate); });
</script>
