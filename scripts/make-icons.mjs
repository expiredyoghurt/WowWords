// Draws the home-screen icon (the happy face with a spark) and renders the PNGs with the pre-installed Playwright.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const face = (t) => `<g transform="${t}">
<circle cx="50" cy="52" r="38" fill="#FFD23F" stroke="#1F2A44" stroke-width="3"/>
<circle cx="37" cy="44" r="4.5" fill="#1F2A44"/><circle cx="63" cy="44" r="4.5" fill="#1F2A44"/>
<path d="M30 56h40c0 14-9 22-20 22s-20-8-20-22z" fill="#1F2A44"/>
<path d="M44 70q6 5 12 0" fill="none" stroke="#FF8A7A" stroke-width="4" stroke-linecap="round"/>
<path d="M82 8v14M75 15h14" stroke="#FF8A7A" stroke-width="5" stroke-linecap="round"/></g>`;
const svg = (t, round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#FFF8E7"${round ? ' rx="96"' : ''}/>${face(t)}</svg>`;
const any = svg('translate(56 56) scale(4)', true);
const mask = svg('translate(102 102) scale(3.08)', false);
writeFileSync(join(root, 'icon.svg'), any);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
const shot = async (markup, size, file) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px">${markup.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div></body>`);
  await page.screenshot({ path: join(root, file), omitBackground: true });
};
await shot(any, 512, 'icon-512.png');
await shot(any, 192, 'icon-192.png');
await shot(mask, 512, 'icon-maskable-512.png');
await browser.close();
console.log('icons written');
