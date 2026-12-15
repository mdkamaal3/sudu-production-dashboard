
import { createApp } from 'vue';
import { createPinia } from 'pinia';

import App from './App.vue';
import './style.css';

function bootstrapApp() {
  const app = createApp(App);

  // Register Pinia state management
  app.use(createPinia());

  // Mount the application
  app.mount('#app');
}

bootstrapApp();
