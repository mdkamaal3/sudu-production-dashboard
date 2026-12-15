<script setup>
import { onMounted } from 'vue';
import { useOrdersStore } from './stores/orders';
import OrderForm from './components/OrderForm.vue';
import OrdersTable from './components/OrdersTable.vue';
const store = useOrdersStore();
onMounted(() => store.fetchOrders());
</script>
<template>
  <div class="app-shell">
    <header class="topbar"><a class="brand" href="#top" aria-label="SuDu AI home"><span class="brand-mark">S</span><span>SuDu<span class="brand-ai">AI</span></span></a><nav aria-label="Main navigation"><a class="nav-active" href="#dashboard">Dashboard</a><a href="#orders">Orders</a></nav><div class="topbar-right"><span class="system-status"><i></i> All systems operational</span><div class="avatar" aria-label="Manufacturing manager">MK</div></div></header>
    <main id="dashboard" class="content">
      <div class="welcome-row"><div><div class="breadcrumb">WORKSPACE <span>/</span> OPERATIONS</div><h1>Production overview<span>.</span></h1><p class="subtitle">Monitor production activity and keep every order moving.</p></div><div class="date-chip"><span class="calendar-icon">▦</span>{{ new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }}</div></div>
      <div class="metrics-grid" aria-label="Order summary">
        <article class="metric-card"><div class="metric-top"><span>Total orders</span><span class="metric-icon navy">▤</span></div><strong>{{ store.total.toString().padStart(2, '0') }}</strong><small>Across all production lines</small></article>
        <article class="metric-card"><div class="metric-top"><span>Pending</span><span class="metric-icon amber">◷</span></div><strong>{{ store.pending.toString().padStart(2, '0') }}</strong><small>Waiting to be started</small></article>
        <article class="metric-card"><div class="metric-top"><span>In progress</span><span class="metric-icon blue">↗</span></div><strong>{{ store.inProgress.toString().padStart(2, '0') }}</strong><small>Currently on the floor</small></article>
        <article class="metric-card"><div class="metric-top"><span>Completed</span><span class="metric-icon green">✓</span></div><strong>{{ store.completed.toString().padStart(2, '0') }}</strong><small>Successfully finished</small></article>
      </div>
      <div v-if="store.error" class="global-error" role="alert"><strong>Something needs attention.</strong> {{ store.error }} <button @click="store.fetchOrders">Retry</button></div>
      <div class="workspace-grid"><div id="orders"><OrdersTable /></div><aside><OrderForm /><div class="insight-card"><div class="insight-icon">✦</div><div><span class="eyebrow">SMART OPERATIONS</span><h3>Keep production on track</h3><p>Clear order visibility helps teams spot bottlenecks early, prioritise work and make confident decisions.</p></div><div class="insight-bottom"><span>SuDu AI · Operations</span><span>↗</span></div></div></aside></div>
      <footer><span>© {{ new Date().getFullYear() }} SuDu AI · Production workspace</span><span>Built for clarity. Designed for momentum.</span></footer>
    </main>
  </div>
</template>
