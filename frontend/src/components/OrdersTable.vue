<script setup>
import { useOrdersStore } from '../stores/orders';
const store = useOrdersStore();
function formatDate(value) { return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }); }
function actionLabel(status) { return status === 'Pending' ? 'Start order' : status === 'In Progress' ? 'Complete order' : 'Reopen order'; }
</script>
<template>
  <section class="table-card" aria-labelledby="orders-title">
    <div class="table-heading"><div><span class="eyebrow">LIVE OVERVIEW</span><h2 id="orders-title">Production orders</h2></div><span class="count-pill">{{ store.total }} total</span></div>
    <div v-if="store.loading" class="empty-state">Loading production orders…</div>
    <div v-else-if="!store.orders.length" class="empty-state"><span class="empty-icon">▤</span><strong>No production orders yet</strong><span>Create your first order to get started.</span></div>
    <div v-else class="table-scroll"><table><thead><tr><th scope="col">Order ID</th><th scope="col">Product</th><th scope="col">Quantity</th><th scope="col">Status</th><th scope="col">Due date</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
      <tbody><tr v-for="order in store.orders" :key="order.id"><td class="order-id">#{{ String(order.id).padStart(4, '0') }}</td><td class="product-cell">{{ order.product_name }}</td><td>{{ order.quantity.toLocaleString() }} units</td><td><span class="status" :class="order.status.toLowerCase().replace(' ', '-')"><i></i>{{ order.status }}</span></td><td>{{ formatDate(order.due_date) }}</td><td><button class="text-button" :aria-label="`${actionLabel(order.status)} for order ${order.id}`" @click="store.updateStatus(order)">{{ actionLabel(order.status) }}</button></td></tr></tbody>
    </table></div>
    <p class="table-footnote">Showing the most relevant orders by due date · Status changes are saved immediately.</p>
  </section>
</template>
