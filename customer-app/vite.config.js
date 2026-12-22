import { webPushWorkerPlugin } from '@cloudgatedevs/cloudgate-app';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const offlineWorker = readFileSync(new URL('./src/offline-worker.js', import.meta.url), 'utf8');
export default defineConfig(({ mode }) => ({
  plugins: [react(), webPushWorkerPlugin({ inboxPath: '/#account', icon: '/icon-192.png', manageLifecycle: false }, offlineWorker)],
  build: { minify: mode !== 'development', sourcemap: mode === 'development' },
  server: { host: true, port: 3000, allowedHosts: ['.api.cloudgate.dev'] },
}));
