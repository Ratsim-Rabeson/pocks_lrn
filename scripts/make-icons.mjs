// Génère les icônes PNG de la PWA à partir de public/favicon.svg (nécessite Playwright).
import { readFileSync } from 'node:fs';
// PLAYWRIGHT_PATH permet d'utiliser une installation globale de Playwright.
const { chromium } = await import(process.env.PLAYWRIGHT_PATH ?? 'playwright');

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [size, file, pad] of [
  [192, 'icon-192.png', 0],
  [512, 'icon-512.png', 0],
  [512, 'icon-512-maskable.png', 0.12],
]) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - 2 * pad));
  await page.setContent(
    `<html><body style="margin:0;background:#0d3b2e;display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px">` +
      svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `) +
      '</body></html>',
  );
  await page.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname });
}
await browser.close();
console.log('Icônes générées');
