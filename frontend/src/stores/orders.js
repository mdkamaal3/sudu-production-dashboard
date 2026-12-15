import { defineStore } from 'pinia';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload.error || 'Request failed.');
    error.details = payload.details;
    error.status = response.status;
    throw error;
  }

  return payload;
}

function sortOrders(orders) {
  return [...orders].sort((a, b) => {
    const dateComparison = a.due_date.localeCompare(b.due_date);

    if (dateComparison !== 0) {
      return dateComparison;
    }

    return b.id - a.id;
  });
}

export const useOrdersStore = defineStore('orders', {
  state: () => ({
    orders: [],
    loading: false,
    saving: false,
    error: ''
  }),

  getters: {
    total: state => state.orders.length,

    inProgress: state =>
      state.orders.filter(order => order.status === 'In Progress').length,

    completed: state =>
      state.orders.filter(order => order.status === 'Completed').length,

    pending: state =>
      state.orders.filter(order => order.status === 'Pending').length
  },

  actions: {
    async fetchOrders() {
      this.loading = true;
      this.error = '';

      try {
        const result = await request('/orders');
        this.orders = sortOrders(result.data);
      } catch (error) {
        this.error = error.message;
      } finally {
        this.loading = false;
      }
    },

    async createOrder(order) {
      this.saving = true;
      this.error = '';

      try {
        const result = await request('/orders', {
          method: 'POST',
          body: JSON.stringify(order)
        });

        this.orders = sortOrders([
          ...this.orders,
          result.data
        ]);

        return true;
      } catch (error) {
        this.error = error.message;
        throw error;
      } finally {
        this.saving = false;
      }
    },

    async updateStatus(order) {
      this.error = '';

      const nextStatus =
        order.status === 'Pending'
          ? 'In Progress'
          : order.status === 'In Progress'
            ? 'Completed'
            : 'Pending';

      try {
        const result = await request(`/orders/${order.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus })
        });

        const index = this.orders.findIndex(
          item => item.id === order.id
        );

        if (index !== -1) {
          this.orders[index] = result.data;
        }

        return true;
      } catch (error) {
        this.error = error.message;
        throw error;
      }
    }
  }
});
