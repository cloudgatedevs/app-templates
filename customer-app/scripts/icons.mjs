// Derive the small install icon from the bundled Cloudgate 512px master.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless:true, ...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {}) });
try {
  const png = await readFile(new URL('../public/icon-512.png',import.meta.url));
  for (const size of [192]) {
    const page = await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
    await page.setContent(`<style>html,body{margin:0}img{display:block;width:100vw;height:100vh}</style><img src="data:image/png;base64,${png.toString('base64')}" alt="Cloudgate">`);
    await page.locator('img').evaluate(image => image.decode());
    await page.screenshot({omitBackground:true,path:fileURLToPath(new URL(`../public/icon-${size}.png`,import.meta.url))});
    await page.close();
  }
} finally { await browser.close(); }
