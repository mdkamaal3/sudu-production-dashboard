
import { defineStore } from 'pinia';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const PAGE_SIZE = 100;

// API request helper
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

// Sort orders by due date (earliest first).
// For equal dates, newer orders appear first.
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
    totalOrders: 0,
    pageSize: PAGE_SIZE,
    offset: 0,
    hasMore: false,

    loading: false,
    loadingMore: false,
    saving: false,
    error: ''
  }),

  getters: {
    // Total orders available in the database
    total: state => state.totalOrders,

    // Number of orders currently loaded
    loadedCount: state => state.orders.length,

    inProgress: state =>
      state.orders.filter(order => order.status === 'In Progress').length,

    completed: state =>
      state.orders.filter(order => order.status === 'Completed').length,

    pending: state =>
      state.orders.filter(order => order.status === 'Pending').length
  },

  actions: {
    // Fetch the first page of production orders
    async fetchOrders() {
      this.loading = true;
      this.error = '';

      try {
        const result = await request(
          `/orders?limit=${this.pageSize}&offset=0`
        );

        this.orders = sortOrders(result.data || []);

        this.totalOrders = result.pagination.total;
        this.offset = this.orders.length;

        this.hasMore = this.offset < this.totalOrders;

        return true;
      } catch (error) {
        this.error = error.message;
        return false;
      } finally {
        this.loading = false;
      }
    },

    // Load the next page of production orders
    async loadMoreOrders() {
      if (this.loadingMore || !this.hasMore) {
        return false;
      }

      this.loadingMore = true;
      this.error = '';

      try {
        const result = await request(
          `/orders?limit=${this.pageSize}&offset=${this.offset}`
        );

        const newOrders = result.data || [];

        // Prevent duplicate orders
        const existingIds = new Set(
          this.orders.map(order => order.id)
        );

        const uniqueOrders = newOrders.filter(
          order => !existingIds.has(order.id)
        );

        this.orders = sortOrders([
          ...this.orders,
          ...uniqueOrders
        ]);

        this.totalOrders = result.pagination.total;

        // Advance by the actual number of records returned
        this.offset += newOrders.length;

        this.hasMore = this.offset < this.totalOrders;

        return true;
      } catch (error) {
        this.error = error.message;
        return false;
      } finally {
        this.loadingMore = false;
      }
    },

    // Create a new production order
    async createOrder(order) {
      this.saving = true;
      this.error = '';

      try {
        await request('/orders', {
          method: 'POST',
          body: JSON.stringify(order)
        });

        const refreshed = await this.fetchOrders();

        if (!refreshed) {
          this.error = 'Order created, but refreshing the order list failed.';
        }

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
          body: JSON.stringify({
            status: nextStatus
          })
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
