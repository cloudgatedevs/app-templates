import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, rm, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { parseArgs } from 'node:util';
import { watch } from 'chokidar';
import { build } from 'esbuild';
import { webPushWorkerSource } from '@cloudgatedevs/cloudgate-app';
import { loadEnv, preview } from 'vite';

const [command, ...args] = process.argv.slice(2);
if (!['build', 'build:dev', 'dev', 'preview'].includes(command)) throw new Error('Unknown web command');

function flutter(...args) {
  const windows = process.platform === 'win32';
  const sdk = process.env.CLOUDGATE_FLUTTER_SDK || process.env.FLUTTER_ROOT ||
    (windows && process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Cloudgate', 'sdks', '3.50.4', 'flutter'));
  const env = { ...process.env, FLUTTER_SUPPRESS_ANALYTICS: 'true' };
  if (sdk && existsSync(join(sdk, 'bin'))) env.PATH = join(sdk, 'bin') + delimiter + process.env.PATH;
  // Only fixed Flutter arguments go through cmd.exe. Preview options never reach a shell.
  execFileSync(windows ? 'cmd.exe' : 'flutter', windows ? ['/d', '/c', 'flutter.bat', ...args] : args,
    { cwd: 'example', env, stdio: 'inherit', windowsHide: true });
}

async function compile(mode) {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const value = key => env[key]?.includes('{{') ? '' : env[key]?.trim() || '';
  const config = {
    idpBaseUrl: value('VITE_IDP_BASE_URL'),
    apiUrl: value('VITE_IDP_API_URL'),
    tenancyName: value('VITE_IDP_TENANCY_NAME'),
    gatewayUrl: value('VITE_CLOUDGATE_API_URL'),
    projectPath: value('VITE_CLOUDGATE_API_PROJECT'),
    webAppId: value('VITE_CLOUDGATE_WEB_APP_ID'),
    environment: value('VITE_CLOUDGATE_API_ENV') || (mode === 'production' ? 'prod' : 'sbx'),
  };

  const get = ['pub', 'get', '--enforce-lockfile'];
  if (process.env.CLOUDGATE_FLUTTER_OFFLINE === '1') {
    try { flutter(...get, '--offline'); }
    catch { flutter(...get); }
  } else flutter(...get);
  flutter('build', 'web', '--release', '--no-pub', '--no-web-resources-cdn', '--no-wasm-dry-run');

  await build({
    entryPoints: ['browser/client.js'], outfile: 'example/build/web/cloudgate.js',
    bundle: true, minify: true, format: 'iife', target: 'es2022',
    banner: { js: 'globalThis.cloudgateConfig = ' + JSON.stringify(config) + ';' },
  });
  await writeFile('example/build/web/sw.js', webPushWorkerSource({ inboxPath: '/?inbox=1', icon: '/icons/Icon-192.png' }));
  await rm('dist', { recursive: true, force: true });
  // Flutter still emits a legacy worker that unregisters itself. This app owns /sw.js.
  await cp('example/build/web', 'dist', {
    recursive: true,
    filter: path => !/(?:flutter_service_worker\.js|\.last_build_id|\.js\.map|\.js\.symbols)$/.test(path),
  });
}

if (command !== 'preview') await compile(command === 'build' ? 'production' : 'development');
if (command === 'dev' || command === 'preview') {
  const { values } = parseArgs({ args, options: {
    host: { type: 'string', default: 'localhost' },
    port: { type: 'string', default: command === 'dev' ? '3000' : '4173' },
    strictPort: { type: 'boolean' },
  } });
  const server = await preview({
    configFile: false, publicDir: false,
    // Preview inherits Vite's allowlist, including Cloudgate's per-workspace hostname.
    server: { allowedHosts: ['.api.cloudgate.dev'] },
    preview: { host: values.host, port: Number(values.port), strictPort: true },
  });
  server.printUrls();
  if (command === 'dev') {
    // Keep serving the last successful build during edits. Coalesce saves that
    // arrive while Flutter is compiling, including on a polling workspace.
    let timer, compiling = false, pending = false;
    function rebuild() {
      if (compiling) { pending = true; return; }
      compiling = true;
      const child = spawn(process.execPath, [process.argv[1], 'build:dev'], { stdio: 'inherit', windowsHide: true });
      child.on('close', code => {
        compiling = false;
        console.log(code === 0 ? 'Flutter Web updated. Refresh the preview.' : 'Build failed. Save changes to retry.');
        if (pending) { pending = false; rebuild(); }
      });
    }
    watch(['lib', 'fonts', 'example/lib', 'example/web', 'browser', 'pubspec.yaml', 'example/pubspec.yaml',
      '.env', '.env.local', '.env.development', '.env.development.local'], { ignoreInitial: true })
      .on('all', () => { clearTimeout(timer); timer = setTimeout(rebuild, 500); });
  }
}
