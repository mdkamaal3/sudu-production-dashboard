
import { defineStore } from 'pinia';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const PAGE_SIZE = 100;

const EMPTY_SUMMARY = {
  total: 0,
  pending: 0,
  inProgress: 0,
  completed: 0
};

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

    // Counts for every order in the database
    summary: { ...EMPTY_SUMMARY },

    loading: false,
    loadingMore: false,
    saving: false,
    error: ''
  }),

  getters: {
    // Total orders available in the database
    total: state => state.summary.total,

    // Number of orders currently loaded
    loadedCount: state => state.orders.length,

    // Database-wide status counts
    pending: state => state.summary.pending,

    inProgress: state => state.summary.inProgress,

    completed: state => state.summary.completed
  },

  actions: {
    // Update summary using the backend response
    updateSummary(summary, fallbackTotal = 0) {
      if (!summary) {
        this.summary = {
          ...EMPTY_SUMMARY,
          total: fallbackTotal
        };
        return;
      }

      this.summary = {
        total: Number(summary.total) || 0,
        pending: Number(summary.pending) || 0,
        inProgress: Number(summary.inProgress) || 0,
        completed: Number(summary.completed) || 0
      };
    },

    // Fetch the first page of production orders
    async fetchOrders() {
      this.loading = true;
      this.error = '';

      try {
        const result = await request(
          `/orders?limit=${this.pageSize}&offset=0`
        );

        this.orders = sortOrders(result.data || []);

        this.totalOrders = Number(result.pagination?.total) || 0;

        this.updateSummary(
          result.summary,
          this.totalOrders
        );

        // Keep total count consistent with pagination
        this.totalOrders = this.summary.total;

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

        this.totalOrders = Number(result.pagination?.total) || 0;

        this.updateSummary(
          result.summary,
          this.totalOrders
        );

        this.totalOrders = this.summary.total;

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
          this.error =
            'Order created, but refreshing the order list failed.';
        }

        return true;
      } catch (error) {
        this.error = error.message;
        throw error;
      } finally {
        this.saving = false;
      }
    },

    // Update an order's status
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

        const updatedOrder = result.data;

        const index = this.orders.findIndex(
          item => item.id === updatedOrder.id
        );

        if (index !== -1) {
          // Adjust database-wide summary counts
          const previousStatus = this.orders[index].status;

          if (
            previousStatus !== updatedOrder.status
          ) {
            const statusKeys = {
              Pending: 'pending',
              'In Progress': 'inProgress',
              Completed: 'completed'
            };

            const previousKey = statusKeys[previousStatus];
            const nextKey = statusKeys[updatedOrder.status];

            if (previousKey && nextKey) {
              this.summary[previousKey] = Math.max(
                0,
                this.summary[previousKey] - 1
              );

              this.summary[nextKey] += 1;
            }
          }

          this.orders[index] = updatedOrder;
          this.orders = sortOrders(this.orders);
        }

        return true;
      } catch (error) {
        this.error = error.message;
        throw error;
      }
    }
  }
});
