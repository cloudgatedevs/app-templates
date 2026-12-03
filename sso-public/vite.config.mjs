import { defineConfig, loadEnv } from 'vite';
import { readFileSync } from 'node:fs';
export default defineConfig(({ mode, command }) => {
  if (command === 'build') return {};
  const env = loadEnv(mode, process.cwd(), '');
  return { server: { host: '0.0.0.0', port: Number(env.PORT || 3000), strictPort: true,
    allowedHosts: ['.api.cloudgate.dev'],
    ...(env.TLS_CERT && env.TLS_KEY ? { https: { cert: readFileSync(env.TLS_CERT), key: readFileSync(env.TLS_KEY) } } : {}) } };
});
