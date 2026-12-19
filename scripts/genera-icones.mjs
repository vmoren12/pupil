// Genera els PNG de la PWA a partir de public/icona.svg amb el Chrome instal·lat.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const svg = await readFile('public/icona.svg', 'utf8');
const [, , , width] = /viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/.exec(svg) ?? [];
const size = Number(width);
if (!size) throw new Error('icona.svg ha de tenir un viewBox quadrat');
// El color del fons és el del primer rectangle: l'emmascarable l'estén fins a les vores.
const background = /<rect[^>]*fill="(#[0-9a-fA-F]{6})"/.exec(svg)?.[1] ?? '#a33b51';
// Les icones emmascarables i la d'iOS han d'omplir tot el quadrat: el sistema hi posa la forma.
const square = svg.replace(/ rx="[\d.]+"/, '');
// L'emmascarable deixa un marge perquè el dibuix quedi dins de la zona segura (el cercle central).
const margin = size * 0.1;
const masked = square.replace(
  /viewBox="[^"]+"/,
  `viewBox="${String(-margin)} ${String(-margin)} ${String(size + 2 * margin)} ${String(size + 2 * margin)}"`,
);
const jobs = [
  ['icona-192.png', 192, svg],
  ['icona-512.png', 512, svg],
  ['icona-mask-512.png', 512, masked],
  ['apple-touch-icon.png', 180, square],
];

const browser = await chromium.launch({ channel: 'chrome' });
for (const [file, px, source] of jobs) {
  const page = await browser.newPage({ viewport: { width: px, height: px } });
  const fill = file.includes('mask') ? background : 'transparent';
  await page.setContent(
    `<style>body{margin:0;background:${fill}}svg{display:block;width:100vw;height:100vh}</style>${source}`,
  );
  await page.screenshot({ path: `public/${file}`, omitBackground: true });
  await page.close();
}
await browser.close();
