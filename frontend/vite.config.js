import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const page = (name) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  // Two separate entry points: the calculator app and the admin dashboard.
  build: { rollupOptions: { input: { app: page('index.html'), admin: page('admin.html') } } },
});
