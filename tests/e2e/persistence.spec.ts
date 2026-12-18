import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';
import {
  codeButton,
  createCase,
  createProtocol,
  finish,
  saved,
  startFrom,
  summaryRow,
  tab,
} from './helpers';

const objective = (page: Page) => page.getByLabel('Objectiu de l’observació');

test('crear cas, protocol i sessió, tancar l’app i recuperar-ho tot', async ({ baseURL }) => {
  // Engega i tanca dos Chrome sencers, i en un ordinador carregat pot trigar força.
  test.setTimeout(150_000);
  const profile = await mkdtemp(join(tmpdir(), 'pupil-'));
  const launch = () =>
    chromium.launchPersistentContext(profile, {
      channel: 'chrome',
      locale: 'ca-ES',
      ...(baseURL ? { baseURL } : {}),
    });
  try {
    let context = await launch();
    let page = await context.newPage();
    await createProtocol(page, 'Conductes pròpies', ['Parlar sense torn', 'Aixecar-se']);
    await page.locator('.code-header', { hasText: 'Parlar sense torn' }).click();
    await page.getByLabel('Definició operativa').fill('Emet paraules sense haver demanat torn.');
    await page.getByRole('radio', { name: 'Estat, amb durada' }).check();
    await saved(page);

    await createCase(page, 'Cas 3r B');
    await tab(page, 'Dades');
    await objective(page).fill('Saber quan deixa la tasca.');
    await saved(page);
    await tab(page, 'Fases');
    await page.getByRole('button', { name: 'Afegir una fase' }).click();
    await page.getByLabel('Inici', { exact: true }).fill('2026-10-01');
    await saved(page);
    await startFrom(page, 'disruptives');
    await codeButton(page, 'Interrompre').click();
    await finish(page);
    await context.close();

    // Procés del navegador tancat del tot; es torna a obrir amb el mateix perfil.
    context = await launch();
    page = await context.newPage();
    await page.goto('/#/sessions');
    await page.getByRole('link', { name: /Conductes disruptives/ }).click();
    await expect(summaryRow(page, 'Interrompre').first()).toHaveText('1');

    await page.goto('/#/casos');
    await page.getByRole('link', { name: /Cas 3r B/ }).click();
    await tab(page, 'Dades');
    await expect(objective(page)).toHaveValue('Saber quan deixa la tasca.');
    await tab(page, 'Subjectes');
    await expect(page.getByLabel('Codi', { exact: true })).toHaveValue('A01');
    await tab(page, 'Fases');
    await expect(page.getByLabel('Inici', { exact: true })).toHaveValue('2026-10-01');

    await page.goto('/#/protocols');
    await page.getByRole('link', { name: /Conductes pròpies/ }).click();
    const code = page.locator('.code-header', { hasText: 'Parlar sense torn' });
    await expect(code).toContainText('Estat, amb durada');
    await code.click();
    await expect(page.getByLabel('Definició operativa')).toHaveValue(
      'Emet paraules sense haver demanat torn.',
    );
    await context.close();
  } finally {
    await rm(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});

test('un canvi acabat d’escriure no es perd si es recarrega la pàgina de seguida', async ({
  page,
}) => {
  await createCase(page, 'Cas 01');
  await tab(page, 'Dades');
  page.on('dialog', (d) => void d.accept());
  await objective(page).fill('Escrit just abans de tancar');
  await page.reload();
  await tab(page, 'Dades');
  await expect(objective(page)).toHaveValue('Escrit just abans de tancar');
});

test('un canvi acabat d’escriure no es perd si es canvia de pantalla', async ({ page }) => {
  await createCase(page, 'Cas 01');
  await tab(page, 'Dades');
  await objective(page).fill('Escrit i fora');
  await page.getByRole('link', { name: 'Protocols' }).click();
  await page.goBack();
  await tab(page, 'Dades');
  await expect(objective(page)).toHaveValue('Escrit i fora');
});

test('funciona sense connexió i no demana res a fora', async ({ page, context, baseURL }) => {
  const external: string[] = [];
  context.on('request', (r) => {
    if (baseURL && !r.url().startsWith(baseURL) && !/^(data|blob):/.test(r.url()))
      external.push(r.url());
  });
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text());
  });
  page.on('pageerror', (e) => problems.push(e.message));

  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Interrompre').click();
  await finish(page);
  await page.reload();
  await expect(summaryRow(page, 'Interrompre').first()).toHaveText('1');
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('16px "IBM Plex Sans"');
  });
  expect(fonts).toBe(true);
  expect(external).toEqual([]);
  expect(problems).toEqual([]);
});

test('si el desament falla, ho explica i no perd el que s’ha escrit', async ({ page }) => {
  await createCase(page, 'Cas 01');
  await tab(page, 'Dades');
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      throw new DOMException('ple', 'QuotaExceededError');
    };
    Object.assign(window, { repair: () => (IDBObjectStore.prototype.put = original) });
  });
  await objective(page).fill('No em perdis');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('El dispositiu s’ha quedat sense espai');
  await page.getByRole('navigation').getByRole('link', { name: 'Casos', exact: true }).click();
  await expect(alert).toContainText('Hi ha canvis sense desar.');
  await page.evaluate(() => {
    (window as unknown as { repair: () => void }).repair();
  });
  await page.getByRole('button', { name: 'Tornar-ho a provar' }).click();
  await expect(alert).toBeEmpty();
  await page.getByRole('link', { name: /Cas 01/ }).click();
  await tab(page, 'Dades');
  await expect(objective(page)).toHaveValue('No em perdis');
});
