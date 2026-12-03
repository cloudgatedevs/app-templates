// Render this template's original SVG into install icons. No remote image assets.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless:true, ...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {}) });
try {
  const svg = await readFile(new URL('../public/icon.svg',import.meta.url),'utf8');
  for (const size of [192,512]) {
    const page = await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
    await page.setContent(`<style>html,body{margin:0;background:#174a40}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
    await page.screenshot({path:fileURLToPath(new URL(`../public/icon-${size}.png`,import.meta.url))});
    await page.close();
  }
} finally { await browser.close(); }
