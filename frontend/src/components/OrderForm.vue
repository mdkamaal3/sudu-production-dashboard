
<script setup>
import { reactive, ref } from 'vue';
import { useOrdersStore } from '../stores/orders';

const emit = defineEmits(['created']);
const store = useOrdersStore();

const form = reactive({
  productName: '',
  quantity: 1,
  dueDate: '',
});

const localError = ref('');

async function submit() {
  if (store.saving) return;

  localError.value = '';

  const productName = form.productName.trim();
  const quantity = Number(form.quantity);
  const dueDate = form.dueDate;

  if (!productName) {
    localError.value = 'Product name is required.';
    return;
  }

  if (productName.length > 120) {
    localError.value = 'Product name cannot exceed 120 characters.';
    return;
  }

  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    localError.value = 'Quantity must be a positive whole number.';
    return;
  }

  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    localError.value = 'Please select a valid due date.';
    return;
  }

  const parsedDate = new Date(`${dueDate}T00:00:00.000Z`);

  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== dueDate
  ) {
    localError.value = 'Please enter a valid calendar date.';
    return;
  }

  try {
    await store.createOrder({
      productName,
      quantity,
      dueDate,
    });

    Object.assign(form, {
      productName: '',
      quantity: 1,
      dueDate: '',
    });

    emit('created');
  } catch (error) {
    const details = error?.details;

    localError.value =
      (details && typeof details === 'object'
        ? Object.values(details).filter(Boolean).join(' ')
        : '') ||
      error?.message ||
      'Unable to create the production order. Please try again.';
  }
}
</script>

<template>
  <form class="form-card" @submit.prevent="submit" novalidate>
    <div class="section-heading">
      <div>
        <span class="eyebrow">WORKFLOW</span>
        <h2>Create production order</h2>
      </div>
      <span class="plus-mark" aria-hidden="true">＋</span>
    </div>

    <label for="productName">Product name</label>
    <input
      id="productName"
      v-model.trim="form.productName"
      name="productName"
      type="text"
      maxlength="120"
      placeholder="e.g. Industrial control unit"
      autocomplete="off"
      required
      :disabled="store.saving"
    />

    <div class="form-grid">
      <div>
        <label for="quantity">Quantity</label>
        <input
          id="quantity"
          v-model.number="form.quantity"
          name="quantity"
          type="number"
          min="1"
          step="1"
          required
          :disabled="store.saving"
        />
      </div>

      <div>
        <label for="dueDate">Due date</label>
        <input
          id="dueDate"
          v-model="form.dueDate"
          name="dueDate"
          type="date"
          required
          :disabled="store.saving"
        />
      </div>
    </div>

    <p
      v-if="localError"
      class="error-text"
      role="alert"
      aria-live="polite"
    >
      {{ localError }}
    </p>

    <button
      class="primary-button"
      type="submit"
      :disabled="store.saving"
      :aria-busy="store.saving"
    >
      {{ store.saving ? 'Creating…' : 'Create order' }}
      <span aria-hidden="true">→</span>
    </button>
  </form>
</template>
