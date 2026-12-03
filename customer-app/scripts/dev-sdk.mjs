import { createServer, mergeConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import config from '../vite.config.js';
const root = fileURLToPath(new URL('..', import.meta.url));
const sdk = path.resolve(root, process.env.CLOUDGATE_SDK_PATH || '../../client-react-app');
// Compile the verified shared controls and scoped stylesheet before Vite resolves them.
await import(pathToFileURL(path.join(sdk, 'scripts/build.mjs')).href);
const server = await createServer(mergeConfig(config({ mode: 'development' }), { configFile: false, root,
  define: { 'import.meta.env.VITE_CLOUDGATE_SDK_SOURCE': JSON.stringify('local') },
  resolve: { alias: [
    { find: '@cloudgatedevs/cloudgate-app/react', replacement: path.join(sdk, 'dist/react.js') },
    { find: '@cloudgatedevs/cloudgate-app/styles.css', replacement: path.join(sdk, 'dist/styles.css') },
    { find: '@cloudgatedevs/cloudgate-app', replacement: path.join(sdk, 'dist/index.js') },
  ], dedupe: ['react', 'react-dom'] }, optimizeDeps: { exclude: ['@cloudgatedevs/cloudgate-app'] },
  server: { fs: { allow: [root, sdk] } },
}));
await server.listen(); server.printUrls();
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await server.close(); process.exit(0); });
