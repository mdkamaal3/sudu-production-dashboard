
<script setup>
import { ref } from 'vue';
import { useOrdersStore } from '../stores/orders';

const store = useOrdersStore();

const updatingOrderId = ref(null);
const actionError = ref('');
const paginationError = ref('');

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function actionLabel(status) {
  return status === 'Pending'
    ? 'Start order'
    : status === 'In Progress'
      ? 'Complete order'
      : 'Reopen order';
}

async function changeStatus(order) {
  if (updatingOrderId.value !== null) return;

  updatingOrderId.value = order.id;
  actionError.value = '';

  try {
    await store.updateStatus(order);
  } catch (error) {
    actionError.value =
      error?.message || `Unable to update order #${order.id}. Please try again.`;
  } finally {
    updatingOrderId.value = null;
  }
}

async function loadMore() {
  if (store.loadingMore || !store.hasMore) return;

  paginationError.value = '';

  try {
    await store.loadMoreOrders();
  } catch (error) {
    paginationError.value =
      error?.message || 'Unable to load more orders. Please try again.';
  }
}
</script>

<template>
  <section class="table-card" aria-labelledby="orders-title">
    <div class="table-heading">
      <div>
        <span class="eyebrow">LIVE OVERVIEW</span>
        <h2 id="orders-title">Production orders</h2>
      </div>

      <span class="count-pill" aria-live="polite">
        {{ store.loadedCount }} of {{ store.total }} loaded
      </span>
    </div>

    <p
      v-if="actionError"
      class="error-text"
      role="alert"
      aria-live="polite"
    >
      {{ actionError }}
    </p>

    <div v-if="store.loading" class="empty-state" role="status">
      Loading production orders…
    </div>

    <div
      v-else-if="!store.orders.length"
      class="empty-state"
    >
      <span class="empty-icon" aria-hidden="true">▤</span>
      <strong>No production orders yet</strong>
      <span>Create your first order to get started.</span>
    </div>

    <template v-else>
      <div class="table-scroll" tabindex="0" aria-label="Scrollable production orders table">
        <table>
          <thead>
            <tr>
              <th scope="col">Order ID</th>
              <th scope="col">Product</th>
              <th scope="col">Quantity</th>
              <th scope="col">Status</th>
              <th scope="col">Due date</th>
              <th scope="col">
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="order in store.orders"
              :key="order.id"
            >
              <td class="order-id">
                #{{ String(order.id).padStart(4, '0') }}
              </td>

              <td class="product-cell">
                {{ order.product_name }}
              </td>

              <td>
                {{ Number(order.quantity).toLocaleString() }} units
              </td>

              <td>
                <span
                  class="status"
                  :class="order.status.toLowerCase().replace(' ', '-')"
                >
                  <i aria-hidden="true"></i>
                  {{ order.status }}
                </span>
              </td>

              <td>{{ formatDate(order.due_date) }}</td>

              <td>
                <button
                  type="button"
                  class="text-button"
                  :disabled="updatingOrderId !== null"
                  :aria-label="`${actionLabel(order.status)} for order ${order.id}`"
                  :aria-busy="updatingOrderId === order.id"
                  @click="changeStatus(order)"
                >
                  {{
                    updatingOrderId === order.id
                      ? 'Updating…'
                      : actionLabel(order.status)
                  }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-if="store.hasMore || paginationError"
        class="pagination-controls"
      >
        <p
          v-if="paginationError"
          class="error-text"
          role="alert"
        >
          {{ paginationError }}
        </p>

        <button
          v-if="store.hasMore"
          type="button"
          class="text-button"
          :disabled="store.loadingMore"
          @click="loadMore"
        >
          {{ store.loadingMore ? 'Loading…' : paginationError ? 'Retry loading orders' : 'Load more orders' }}
        </button>
      </div>
    </template>

    <p class="table-footnote">
      Showing {{ store.loadedCount }} of {{ store.total }} orders ·
      Sorted by due date · Status changes are saved immediately.
    </p>
  </section>
</template>
