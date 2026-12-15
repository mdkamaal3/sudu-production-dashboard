<script setup>
import { reactive, ref } from 'vue';
import { useOrdersStore } from '../stores/orders';
const emit = defineEmits(['created']);
const store = useOrdersStore();
const form = reactive({ productName: '', quantity: 1, dueDate: '' });
const localError = ref('');
async function submit() {
  localError.value = '';
  try {
    await store.createOrder({ productName: form.productName, quantity: Number(form.quantity), dueDate: form.dueDate });
    Object.assign(form, { productName: '', quantity: 1, dueDate: '' }); emit('created');
  } catch (error) { localError.value = Object.values(error.details || {}).join(' ' ) || error.message; }
}
</script>
<template>
  <form class="form-card" @submit.prevent="submit">
    <div class="section-heading"><div><span class="eyebrow">WORKFLOW</span><h2>Create production order</h2></div><span class="plus-mark">＋</span></div>
    <label for="productName">Product name</label>
    <input id="productName" v-model.trim="form.productName" name="productName" maxlength="120" placeholder="e.g. Industrial control unit" required />
    <div class="form-grid">
      <div><label for="quantity">Quantity</label><input id="quantity" v-model.number="form.quantity" type="number" min="1" step="1" required /></div>
      <div><label for="dueDate">Due date</label><input id="dueDate" v-model="form.dueDate" type="date" required /></div>
    </div>
    <p v-if="localError" class="error-text" role="alert">{{ localError }}</p>
    <button class="primary-button" type="submit" :disabled="store.saving">{{ store.saving ? 'Creating…' : 'Create order' }} <span aria-hidden="true">→</span></button>
  </form>
</template>
