// Renders the store listing images into store/: three 1280x800 screenshots
// and a 440x280 promo tile. Run with: npm run store-images
//
// The images are illustrations, not captures of YouTube, so the listing shows
// neither YouTube's interface nor other people's videos.
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'store');
await mkdir(out, { recursive: true });
const logo = await readFile(path.join(root, 'logo/on.svg'), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

// ---- The real popup, rendered with stand-in settings --------------------
async function popupImage(settings) {
  const popup = await browser.newPage({ viewport: { width: 316, height: 420 }, deviceScaleFactor: 2 });
  await popup.addInitScript((settings) => {
    const listeners = [];
    globalThis.chrome = {
      storage: {
        local: { get: async () => settings, set: async () => {} },
        onChanged: { addListener: (l) => listeners.push(l) },
      },
      commands: { getAll: async () => [{ name: 'toggle', shortcut: 'Alt+Shift+H' }] },
      tabs: { create: () => {} },
    };
  }, settings);
  await popup.goto(pathToFileURL(path.join(root, 'extension/popup/popup.html')).href);
  await popup.waitForTimeout(300);
  const png = await popup.locator('body').screenshot();
  await popup.close();
  return `data:image/png;base64,${png.toString('base64')}`;
}
const popupDefault = await popupImage({});
const popupElapsed = await popupImage({ playerTime: 'elapsed', watchedBar: false });

// ---- Shared look --------------------------------------------------------
const css = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { width: 1280px; height: 800px; background: #1b1c20; color: #f3f2ee;
         font-family: Lato, sans-serif; display: flex; flex-direction: column;
         padding: 64px 72px; gap: 48px; justify-content: center; overflow: hidden; }
  h1 { font-size: 54px; font-weight: 900; letter-spacing: -0.02em; line-height: 1.05; }
  h1 em { font-style: normal; color: #ff7a59; }
  .sub { margin-top: 14px; font-size: 22px; color: #a9a8a2; }
  .label { font-size: 15px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #8b8a85; margin-bottom: 14px; }
  .label.after { color: #ff7a59; }
  .cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
  .card { width: 260px; }
  .thumb { position: relative; height: 146px; border-radius: 12px; overflow: hidden; }
  .badge { position: absolute; right: 8px; bottom: 8px; padding: 2px 7px; border-radius: 5px;
           background: rgb(0 0 0 / 0.8); color: #fff; font-size: 15px; font-weight: 700; }
  .title { margin-top: 10px; font-size: 17px; font-weight: 700; }
  .meta { margin-top: 3px; font-size: 14px; color: #8b8a85; }
`;
const thumbs = [
  'linear-gradient(135deg, #2e7d5b, #123d2c)',
  'linear-gradient(135deg, #c0563b, #5a1f12)',
  'linear-gradient(135deg, #3b6fc0, #14305a)',
  'linear-gradient(135deg, #a88a2c, #4a3a0c)',
];
const shapes = [
  '<svg viewBox="0 0 260 146" width="260" height="146"><circle cx="130" cy="73" r="34" fill="none" stroke="rgb(255 255 255 / .35)" stroke-width="4"/><line x1="130" y1="0" x2="130" y2="146" stroke="rgb(255 255 255 / .35)" stroke-width="4"/></svg>',
  '<svg viewBox="0 0 260 146" width="260" height="146"><path d="M0 120 Q65 60 130 100 T260 70 V146 H0Z" fill="rgb(255 255 255 / .18)"/></svg>',
  '<svg viewBox="0 0 260 146" width="260" height="146"><rect x="70" y="35" width="120" height="76" rx="10" fill="rgb(255 255 255 / .2)"/><path d="M118 58 L146 73 L118 88Z" fill="rgb(255 255 255 / .6)"/></svg>',
  '<svg viewBox="0 0 260 146" width="260" height="146"><polygon points="130,20 160,80 100,80" fill="rgb(255 255 255 / .25)"/><rect x="95" y="90" width="70" height="30" rx="4" fill="rgb(255 255 255 / .2)"/></svg>',
];
const videos = [
  ['Grand Final, Game 5', 'Esports League', '2:45:12'],
  ['Championship Round 3', 'Fight Night', '58:40'],
  ['Season Finale Reaction', 'The Watch Club', '1:12:05'],
  ['Overtime Thriller, Full Match', 'Sports Replay', '2:01:33'],
];
const cards = (withBadges) => videos.map(([title, channel, length], i) => `
  <div class="card">
    <div class="thumb" style="background:${thumbs[i]}">${shapes[i]}${withBadges ? `<span class="badge">${length}</span>` : ''}</div>
    <div class="title">${title}</div><div class="meta">${channel}</div>
  </div>`).join('');

async function render(name, html, { width = 1280, height = 800 } = {}) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>${css}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(`store/${name}.png`);
}

// 1. Thumbnails, before and after.
await render('screenshot-1-thumbnails', `
  <div><h1>Video lengths <em>can spoil the ending.</em></h1>
  <p class="sub">A 2:45:12 final means it went the distance. no-spoil hides it.</p></div>
  <div style="display:flex; gap:64px; align-items:flex-start">
    <div><p class="label">Without no-spoil</p><div class="cards">${cards(true)}</div></div>
    <div><p class="label after">With no-spoil</p><div class="cards">${cards(false)}</div></div>
  </div>`);

// 2. The player, before and after, with "Elapsed only".
const player = (time, progress) => `
  <div style="width:540px; height:340px; border-radius:16px; position:relative; overflow:hidden; background:${thumbs[0]}">
    ${shapes[0].replace('width="260" height="146"', 'width="540" height="340" preserveAspectRatio="xMidYMid slice"')}
    <div style="position:absolute; left:0; right:0; bottom:0; height:90px; background:linear-gradient(transparent, rgb(0 0 0 / .7))"></div>
    ${progress ? `<div style="position:absolute; left:20px; right:20px; bottom:58px; height:5px; border-radius:3px; background:rgb(255 255 255 / .3)"><div style="width:44%; height:100%; border-radius:3px; background:#ff7a59"></div></div>` : ''}
    <div style="position:absolute; left:20px; bottom:16px; display:flex; gap:14px; align-items:center">
      <svg width="22" height="22" viewBox="0 0 22 22"><rect x="4" y="3" width="5" height="16" rx="1" fill="#fff"/><rect x="13" y="3" width="5" height="16" rx="1" fill="#fff"/></svg>
      <span style="font-size:20px; font-weight:700; color:#fff; padding:4px 12px; border-radius:16px; background:rgb(0 0 0 / .45)">${time}</span>
    </div>
  </div>`;
await render('screenshot-2-player', `
  <div><h1>So can the <em>progress bar.</em></h1>
  <p class="sub">Hide the bar and the length. Keep the time watched if you like. Seek with the arrow keys.</p></div>
  <div style="display:flex; gap:56px">
    <div><p class="label">Without no-spoil</p>${player('1:12:40 / 2:45:12', true)}</div>
    <div><p class="label after">With no-spoil, elapsed time on</p>${player('1:12:40', false)}</div>
  </div>`);

// 3. The settings popup.
await render('screenshot-3-settings', `
  <div style="display:flex; align-items:center; gap:90px; height:100%">
    <div style="flex:1">
      <h1>Pick what<br><em>to hide.</em></h1>
      <p class="sub" style="line-height:1.5; margin-top:24px">Player time, progress bars, thumbnail lengths, the watched bar, chapters and picture in picture, each on its own switch.<br><br>Changes apply right away, no reload. Alt+Shift+H turns it all off and on.</p>
    </div>
    <div style="display:flex; gap:28px; align-items:flex-start">
      <img src="${popupDefault}" width="316" style="border-radius:12px; box-shadow:0 20px 60px rgb(0 0 0 / .5)">
      <img src="${popupElapsed}" width="316" style="border-radius:12px; box-shadow:0 20px 60px rgb(0 0 0 / .5); margin-top:60px">
    </div>
  </div>`);

// Small promo tile.
await render('promo-small-440x280', `
  <div style="position:fixed; inset:0; display:flex; flex-direction:column; justify-content:center; gap:16px; padding:0 36px; background:#1b1c20; border-bottom:6px solid #ff7a59">
    <div style="display:flex; align-items:center; gap:16px">
      <div style="width:72px; height:72px">${logo.replace('<svg ', '<svg width="72" height="72" ')}</div>
      <span style="font-size:44px; font-weight:900; letter-spacing:-0.02em">no-spoil</span>
    </div>
    <p style="font-size:20px; line-height:1.35; color:#d6d5cf">Hide video lengths and<br>progress bars on YouTube.</p>
  </div>`, { width: 440, height: 280 });

await browser.close();
