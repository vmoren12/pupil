// Genera els PNG de la PWA a partir de public/icona.svg amb el Chrome instal·lat.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const svg = await readFile('public/icona.svg', 'utf8');
// Les icones emmascarables i la d'iOS han d'omplir tot el quadrat: el sistema hi posa la forma.
const square = svg.replace(' rx="12"', '');
const jobs = [
  ['icona-192.png', 192, svg],
  ['icona-512.png', 512, svg],
  ['icona-mask-512.png', 512, square.replace('viewBox="0 0 64 64"', 'viewBox="-6 -6 76 76"')],
  ['apple-touch-icon.png', 180, square],
];

const browser = await chromium.launch({ channel: 'chrome' });
for (const [file, size, source] of jobs) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const background = file.includes('mask') ? '#a33a52' : 'transparent';
  await page.setContent(
    `<style>body{margin:0;background:${background}}svg{display:block;width:100vw}</style>${source}`,
  );
  await page.screenshot({ path: `public/${file}`, omitBackground: true });
  await page.close();
}
await browser.close();
