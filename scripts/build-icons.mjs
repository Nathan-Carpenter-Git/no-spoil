// Renders logo/*.svg into the PNG sizes the extension needs, plus a preview
// sheet. Run with: npm run icons
import { chromium } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const sizes = [16, 32, 48, 128];
const browser = await chromium.launch();
const page = await browser.newPage();
await mkdir(path.join(root, 'extension/icons'), { recursive: true });

for (const name of ['on', 'off']) {
  const svg = await readFile(path.join(root, `logo/${name}.svg`), 'utf8');
  for (const size of sizes) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.locator('svg').screenshot({ path: path.join(root, `extension/icons/${name}-${size}.png`), omitBackground: true });
  }
}

// Preview: both icons at every size, on a light and a dark toolbar.
const on = await readFile(path.join(root, 'logo/on.svg'), 'utf8');
const off = await readFile(path.join(root, 'logo/off.svg'), 'utf8');
const row = (svg) => [...sizes, 256].map((s) => `<div style="width:${s}px;height:${s}px">${svg}</div>`).join('');
const panel = (bg, fg) => `<div style="background:${bg};color:${fg};padding:24px;display:flex;flex-direction:column;gap:20px">
  <div style="display:flex;gap:28px;align-items:flex-end">${row(on)}<span>on</span></div>
  <div style="display:flex;gap:28px;align-items:flex-end">${row(off)}<span>off</span></div></div>`;
await page.setViewportSize({ width: 760, height: 800 });
await page.setContent(`<style>*{margin:0;font:14px sans-serif}svg{width:100%;height:100%;display:block}</style>
  ${panel('#f1f3f4', '#333')}${panel('#202124', '#ddd')}`);
await page.screenshot({ path: path.join(root, 'logo/preview.png'), fullPage: true });
await browser.close();
