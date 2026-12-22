import { webPushWorkerPlugin } from '@cloudgatedevs/cloudgate-app';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => ({
  plugins: [react(), webPushWorkerPlugin({ inboxPath: '/?inbox=1' })],
  build: { minify: mode !== 'development', sourcemap: mode === 'development' },
  server: { host: true, port: 3000, allowedHosts: ['.api.cloudgate.dev'] },
}));
