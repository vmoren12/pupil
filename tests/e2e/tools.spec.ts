import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Download, type Page } from '@playwright/test';
import { choose, createCase, loadExample, open, startFrom, tab } from './helpers';

const read = async (download: Download) => readFile(await download.path());

const downloaded = async (page: Page, act: () => Promise<void>) => {
  const [download] = await Promise.all([page.waitForEvent('download'), act()]);
  return download;
};

test.describe('primera vegada', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('la benvinguda es pot recórrer, és accessible i no torna a sortir', async ({ page }) => {
    await page.goto('/');
    const dialog = page.getByRole('dialog');
    for (const title of [
      'Observar amb mètode',
      'Les dades no surten d’aquest dispositiu',
      'Per on vols començar?',
    ]) {
      await expect(dialog.getByRole('heading', { name: title })).toBeFocused();
      const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      const next = dialog.getByRole('button', { name: 'Continuar' });
      if (await next.isVisible()) await next.click();
    }
    await dialog.getByRole('button', { name: /Veure dades d’exemple/ }).click();
    await expect(page.getByText('Exemple: alumne de 4t').first()).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Inici' })).toBeVisible();
    await expect(dialog).toHaveCount(0);
  });

  test('amb Esc s’omet', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Inici' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

const PASSWORD = 'quatre paraules ben triades';

async function setPassword(page: Page) {
  await open(page, '#/configuracio');
  await page.getByRole('button', { name: 'Posar una contrasenya' }).click();
  await page.getByLabel('Contrasenya nova', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Repetir la contrasenya nova').fill(PASSWORD);
  await page.getByRole('dialog').getByRole('button', { name: 'Posar una contrasenya' }).click();
  await expect(page.getByText('ja estan xifrades')).toBeVisible();
}

const locked = (page: Page) => page.getByRole('heading', { name: 'PUPIL està blocada' });

async function unlock(page: Page, password = PASSWORD) {
  await page.getByLabel('Contrasenya').fill(password);
  await page.keyboard.press('Enter');
}

test('amb contrasenya, les dades es xifren, la demana en obrir i es pot treure', async ({
  page,
  context,
}) => {
  await loadExample(page);
  const other = await context.newPage();
  await open(other, '#/casos');
  await setPassword(page);
  // Una altra pestanya oberta també queda blocada.
  await expect(locked(other)).toBeVisible();
  await other.close();

  const stored = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const request = indexedDB.open('pupil');
        request.onerror = () => {
          reject(new Error('No s’ha pogut obrir'));
        };
        request.onsuccess = () => {
          const get = request.result.transaction('cases').objectStore('cases').getAll();
          get.onsuccess = () => {
            resolve(Object.keys((get.result as object[])[0] ?? {}).join());
          };
        };
      }),
  );
  expect(stored).not.toContain('name');
  expect(stored).toContain('sealed');

  await page.getByRole('button', { name: 'Blocar ara' }).last().click();
  await expect(locked(page)).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  await unlock(page, 'una altra cosa');
  await expect(page.getByText('La contrasenya no és correcta.')).toBeVisible();
  await unlock(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Configuració' })).toBeVisible();
  await open(page, '#/casos');
  // `open` navega dins de la mateixa pàgina: la clau encara hi és.
  await expect(page.getByText('Exemple: alumne de 4t').first()).toBeVisible();

  await open(page, '#/configuracio');
  await page.getByRole('button', { name: 'Treure la contrasenya' }).click();
  await page.getByLabel('Contrasenya actual').fill(PASSWORD);
  await page.getByRole('dialog').getByRole('button', { name: 'Treure la contrasenya' }).click();
  await expect(page.getByText('S’ha tret la contrasenya')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Configuració' })).toBeVisible();
});

test('un registre interromput es recupera encara que hi hagi contrasenya', async ({ page }) => {
  await setPassword(page);
  await startFrom(page, 'disruptives');
  await page.locator('.code-button', { hasText: 'Interrompre' }).click();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(locked(page)).toBeVisible();
  await unlock(page);
  await expect(page.locator('.code-button, .interrupted').first()).toBeVisible();
});

test('sense fer-hi res, es bloca sola, però no durant un registre', async ({ page }) => {
  await page.clock.install();
  await setPassword(page);
  await page.evaluate(() => {
    const key = 'pupil-preferencies';
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as { state: object };
    saved.state = { ...saved.state, lockMinutes: 5 };
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await unlock(page);
  await startFrom(page, 'disruptives');
  await page.clock.runFor('06:00');
  await expect(page.locator('.recorder')).toBeVisible();
  await page.getByRole('button', { name: 'Acabar' }).click();
  await expect(page.getByRole('heading', { name: 'Resum' })).toBeVisible();
  await page.clock.runFor('06:00');
  await expect(locked(page)).toBeVisible();
});

test('si s’oblida la contrasenya, es pot esborrar tot i tornar a començar', async ({ page }) => {
  await loadExample(page);
  await setPassword(page);
  await page.reload();
  await page.getByText('He oblidat la contrasenya').click();
  await page.getByRole('button', { name: 'Esborrar totes les dades' }).click();
  await page.getByLabel(/Escriu ESBORRAR/).fill('esborrar');
  await page.getByRole('dialog').getByRole('button', { name: 'Esborrar totes les dades' }).click();
  await expect(locked(page)).toHaveCount(0);
  await open(page, '#/casos');
  await expect(page.getByText('Exemple: alumne de 4t')).toHaveCount(0);
});

test('importa un protocol d’un full de càlcul i explica què cal revisar', async ({ page }) => {
  await open(page, '#/protocols/importar');
  const template = await downloaded(page, () =>
    page.getByRole('button', { name: 'Baixar la plantilla' }).click(),
  );
  expect((await read(template)).subarray(0, 2).toString()).toBe('PK');
  await page.setInputFiles('input[type=file]', {
    name: 'codis.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Nom;Tipus;Definició\r\nCridar;Puntual;Alça la veu\r\n;Estat;\r\n'),
  });
  await expect(page.getByText('Cridar').first()).toBeVisible();
  await expect(page.locator('.problems')).toBeVisible();
  await page.getByRole('button', { name: 'Importar el protocol' }).click();
  await expect(page.locator('.code-header', { hasText: 'Cridar' })).toBeVisible();
});

test('un cas viatja sencer d’un dispositiu a un altre', async ({ page, browser, baseURL }) => {
  await loadExample(page);
  await open(page, '#/casos/exemple-alumne');
  await choose(page, 'Exportar');
  await page.getByRole('radio', { name: 'PUPIL' }).check();
  const file = await read(
    await downloaded(page, () => page.getByRole('button', { name: 'Baixar el fitxer' }).click()),
  );

  const device = await browser.newContext({ ...(baseURL ? { baseURL } : {}), locale: 'ca-ES' });
  const second = await device.newPage();
  await open(second, '#/casos');
  const [chooser] = await Promise.all([
    second.waitForEvent('filechooser'),
    second.getByRole('button', { name: 'Obrir un cas' }).click(),
  ]);
  await chooser.setFiles({ name: 'cas.json', mimeType: 'application/json', buffer: file });
  await second.getByRole('dialog').getByRole('button').last().click();
  await open(second, '#/analisi?cas=exemple-alumne');
  await expect(second.locator('.figure').first()).toBeVisible();
  await device.close();
});

test('el mapa de transicions es pot moure, triar i filtrar', async ({ page }) => {
  await loadExample(page);
  await open(page, '#/analisi?cas=exemple-alumne');
  const expert = page.getByRole('switch', { name: 'Mode expert' });
  await page.locator('.switch', { has: expert }).click();
  await tab(page, 'Seqüències');
  const map = page.locator('[data-figure^="seq-diagram"]');
  const card = map.getByRole('region', { name: 'Detall del mapa' });
  const node = map.locator('.map-node', { hasText: 'PT' });
  const reset = map.getByRole('button', { name: 'Tornar a col·locar el mapa' });
  const place = async () => {
    const box = await node.locator('.swatch').boundingBox();
    if (!box) throw new Error('El cercle no es veu');
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  // Arrossegar mou el cercle i no el tria.
  await node.scrollIntoViewIfNeeded();
  const before = await place();
  await page.mouse.move(before.x, before.y);
  await page.mouse.down();
  await page.mouse.move(before.x - 90, before.y + 60, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await place()).x - before.x)).toBe(-90);
  await expect(node).toHaveAttribute('aria-pressed', 'false');

  // Triar una conducta n'obre la fitxa; des de la fitxa es va a la transició.
  await node.click();
  await expect(card.getByRole('heading', { name: 'Parlar sense torn' })).toBeVisible();
  await card
    .getByRole('button', { name: /Treballar en la tasca/ })
    .first()
    .click();
  await expect(card).toContainText('Freqüència esperada');
  await node.press('Escape');
  await expect(card).toContainText('Les més probables');

  await expect(reset).toBeEnabled();
  await reset.click();
  await expect.poll(async () => Math.round((await place()).x - before.x)).toBe(0);

  // Els filtres treuen fletxes i conductes.
  const edges = map.locator('.map-edge');
  const all = await edges.count();
  await page.getByRole('slider', { name: 'Probabilitat mínima' }).fill('30');
  expect(await edges.count()).toBeLessThan(all);
  await page.getByRole('button', { name: 'Parlar sense torn', pressed: true }).click();
  await expect(node).toHaveCount(0);
  await page.getByRole('radio', { name: 'Xarxa' }).check();

  // L'informe el refà amb els mateixos filtres, com a imatge.
  const shown = await edges.count();
  await map.getByRole('button', { name: 'Més accions' }).click();
  await page.getByRole('menuitem', { name: 'Afegir a l’informe' }).click();
  await expect(map.getByText('A l’informe')).toBeVisible();
  await page.waitForTimeout(500);
  await open(page, '#/casos/exemple-alumne/informe');
  const printed = page.locator('.paper [data-figure^="seq-diagram"]');
  await expect(printed.getByRole('img')).toBeVisible();
  await expect(printed.locator('.edge')).toHaveCount(shown);
  await expect(printed.getByRole('button')).toHaveCount(0);
});

test('el detall del mapa té mida fixa, es desplaça i es minimitza', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await loadExample(page);
  await open(page, '#/analisi?cas=exemple-alumne');
  const expert = page.getByRole('switch', { name: 'Mode expert' });
  await page.locator('.switch', { has: expert }).click();
  await tab(page, 'Seqüències');
  const map = page.locator('[data-figure^="seq-diagram"]');
  const card = map.getByRole('region', { name: 'Detall del mapa' });
  const body = card.locator('.map-body');
  const size = async (part = card) => {
    const box = await part.boundingBox();
    return [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)];
  };

  // Triar no en canvia la mida; el que no hi cap es desplaça, amb el títol a la vista.
  const open0 = await size();
  await map.locator('.map-node', { hasText: 'PT' }).click();
  const title = card.getByRole('heading', { name: 'Parlar sense torn' });
  await expect(title).toBeVisible();
  expect(await size()).toEqual(open0);
  await body.hover();
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => body.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  await expect(title).toBeInViewport();

  // Minimitzat, el mapa s'eixampla i es continua veient què hi ha triat.
  const chart = map.locator('.map');
  const [narrow = 0] = await size(chart);
  await card.getByRole('button', { name: 'Minimitzar el detall' }).click();
  await expect(body).toBeHidden();
  await expect(title).toBeVisible();
  expect((await size(chart))[0]).toBeGreaterThan(narrow + 150);
  const show = card.getByRole('button', { name: 'Mostrar el detall' });
  await expect(show).toBeFocused();
  await show.press('Enter');
  await expect(body).toBeVisible();
  expect(await size()).toEqual(open0);

  // Al mòbil no hi ha desplaçament dins de la fitxa: creix amb el contingut.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => body.evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0);
});

test('les figures triades surten a l’informe, i el que s’hi escriu es desa', async ({ page }) => {
  await loadExample(page);
  await open(page, '#/analisi?cas=exemple-alumne');
  const figure = page.locator('.figure').first();
  const title = (await figure.getByRole('heading').textContent()) ?? '';
  await open(page, '#/casos/exemple-alumne/informe');
  await expect(page.locator('.paper').getByText(title).first()).toBeVisible();
  const notes = page.getByRole('textbox').last();
  await notes.fill('Text de prova per a l’equip');
  await notes.blur();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.paper')).toContainText('Text de prova per a l’equip');
});

test('les sessions d’un altre dispositiu s’afegeixen a un cas fet a part', async ({
  page,
  browser,
  baseURL,
}) => {
  await loadExample(page);
  await open(page, '#/casos/exemple-alumne');
  await choose(page, 'Exportar');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: 'Algunes sessions' }).check();
  const checks = dialog.getByRole('checkbox');
  const total = await checks.count();
  expect(total).toBeGreaterThan(1);
  for (let i = 1; i < total; i++) await checks.nth(i).uncheck();
  await dialog.getByRole('radio', { name: 'PUPIL' }).check();
  const file = await read(
    await downloaded(page, () => dialog.getByRole('button', { name: 'Baixar el fitxer' }).click()),
  );

  // L'altre dispositiu té el seu propi cas, amb el mateix nom però fet pel seu compte.
  const device = await browser.newContext({ ...(baseURL ? { baseURL } : {}), locale: 'ca-ES' });
  const second = await device.newPage();
  await createCase(second, 'Exemple: alumne de 4t');
  await open(second, '#/sessions/importar');
  const [chooser] = await Promise.all([
    second.waitForEvent('filechooser'),
    second.getByRole('button', { name: 'Obrir un fitxer de PUPIL' }).click(),
  ]);
  await chooser.setFiles({ name: 'sessions.json', mimeType: 'application/json', buffer: file });
  const ask = second.getByRole('dialog');
  await expect(ask.getByRole('combobox', { name: 'On vols posar les sessions' })).toContainText(
    'Exemple: alumne de 4t',
  );
  await ask.getByRole('button', { name: 'Importar' }).click();
  await expect(second.getByText('Sessions afegides a «Exemple: alumne de 4t»')).toBeVisible();
  await second.getByRole('button', { name: 'Veure el cas' }).click();
  await expect(second.getByText('1 sessió')).toBeVisible();
  // Només hi ha un cas: el que ja hi era.
  await open(second, '#/casos');
  await expect(second.locator('.list > li')).toHaveCount(1);

  // A la sessió, el llapis li posa nom.
  await open(second, '#/sessions');
  await second.locator('.session-row').first().click();
  await second.getByRole('button', { name: 'Canviar el nom de la sessió' }).click();
  await second.getByRole('textbox', { name: 'Canviar el nom de la sessió' }).fill('Matemàtiques');
  await second.keyboard.press('Enter');
  await expect(second.getByRole('heading', { level: 1, name: 'Matemàtiques' })).toBeVisible();
  await second.reload();
  await expect(second.getByRole('heading', { level: 1, name: 'Matemàtiques' })).toBeVisible();
  await device.close();
});
