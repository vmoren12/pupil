import { expect, test } from '@playwright/test';
import { codeButton, finish, open, startFrom, summaryRow } from './helpers';

test('de la primera pantalla al primer registre en dos tocs', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Conductes disruptives a l’aula/ }).click();
  await page.getByRole('button', { name: 'Començar' }).click();
  await codeButton(page, 'Parlar sense torn').click();
  await expect(codeButton(page, 'Parlar sense torn')).toContainText('1');
  await finish(page);
  await expect(summaryRow(page, 'Parlar sense torn').first()).toHaveText('1');
  await page.getByRole('link', { name: 'Cas 01' }).click();
  await expect(page.locator('.session-row')).toHaveCount(1);
});

test('pausa, desfer i tecles', async ({ page }) => {
  await page.clock.install();
  await startFrom(page, 'disruptives');
  const talk = codeButton(page, 'Parlar sense torn');
  await page.keyboard.press('p');
  await page.keyboard.press('p');
  await expect(talk).toContainText('2');
  await page.keyboard.press('Control+z');
  await expect(talk).toContainText('1');
  await page.getByRole('button', { name: /Desfer/ }).click();
  await expect(talk).toContainText('0');
  await expect(page.getByRole('button', { name: /Desfer/ })).toBeDisabled();

  await page.clock.runFor(10_000);
  await page.keyboard.press('Space');
  await expect(page.getByText('Sessió en pausa. El temps no compta.')).toBeVisible();
  await expect(talk).toBeDisabled();
  const shown = await page.getByRole('timer').textContent();
  await page.clock.runFor(60_000);
  await expect(page.getByRole('timer')).toHaveText(shown ?? '');
  await page.keyboard.press('Space');
  await page.clock.runFor(5_000);
  await expect(page.getByRole('timer')).not.toHaveText(shown ?? '');
  await expect(talk).toBeEnabled();
});

test('mantenir premut obre els detalls sense aturar el registre', async ({ page }) => {
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Interrompre').click({ delay: 700 });
  const panel = page.getByRole('complementary', { name: 'Detalls' });
  await panel.getByRole('button', { name: 'Demanda o instrucció', exact: true }).click();
  await panel.getByRole('button', { name: 'Atenció de l’adult', exact: true }).click();
  await panel.getByRole('textbox', { name: 'Comentari' }).fill('Mira qui riu');
  await codeButton(page, 'Parlar sense torn').click();
  await expect(codeButton(page, 'Interrompre')).toContainText('1');
  await finish(page);
  const row = page.getByRole('row', { name: /Interrompre.*Demanda o instrucció/ });
  await expect(row).toContainText('Atenció de l’adult');
  await expect(row).toContainText('Mira qui riu');
});

test('els detalls de qualsevol registre anterior es completen des del plafó', async ({ page }) => {
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Parlar sense torn').click();
  await codeButton(page, 'Interrompre').click();
  await codeButton(page, 'Fer sorolls').click();
  const details = page.locator('.recorder-foot').getByRole('button', { name: /Detalls/ });
  await expect(details).toContainText('Fer sorolls');
  await details.click();
  const panel = page.getByRole('complementary', { name: 'Detalls' });
  const live = page.locator('.live .etogram');
  await expect(panel.locator('.panel-head')).toContainText('Fer sorolls');
  await expect(panel).toContainText('3 de 3');
  await expect(live).toHaveAttribute('data-focus', 'true');

  await panel.getByRole('button', { name: 'Registre anterior' }).click();
  await expect(panel.locator('.panel-head')).toContainText('Interrompre');
  await expect(details).toContainText('Interrompre');
  await expect(live.locator('.etogram-row[data-active] .mark[data-selected="true"]')).toHaveCount(
    1,
  );
  await panel.getByRole('button', { name: 'Demanda o instrucció', exact: true }).click();
  const history = panel.getByRole('region', { name: /Registrat fins ara/ });
  const toggle = history.getByRole('button', { name: /Registrat fins ara/ });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(history.getByRole('button', { name: /Interrompre/ })).toContainText(
    'Demanda o instrucció',
  );

  await history.getByRole('button', { name: /Parlar sense torn/ }).click();
  await expect(panel.locator('.panel-head')).toContainText('Parlar sense torn');
  await expect(panel).toContainText('1 de 3');
  await details.click();
  await expect(panel).toBeHidden();
  await expect(live).not.toHaveAttribute('data-focus');

  await finish(page);
  await expect(page.getByRole('row', { name: /Interrompre.*Demanda o instrucció/ })).toBeVisible();
});

test('si l’app es tanca a mitja sessió, es recupera tot i el temps del mig no compta', async ({
  page,
}) => {
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Treballar en la tasca').click();
  await codeButton(page, 'Parlar sense torn').click();
  await page.waitForTimeout(1200);
  await page.goto('about:blank');
  await page.waitForTimeout(11_000);
  await page.goto('/');
  await page.getByRole('link', { name: 'Tornar-hi' }).click();
  await expect(page.getByRole('heading', { name: 'La sessió es va interrompre' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar la sessió' }).click();
  await expect(codeButton(page, 'Parlar sense torn')).toContainText('1');
  await expect(codeButton(page, 'Treballar en la tasca')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('timer')).toHaveText(/0:0[1-3]/);
  await finish(page);
});

test('una sessió acabada per error es pot continuar', async ({ page }) => {
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Parlar sense torn').click();
  await finish(page);
  await page.getByRole('button', { name: 'Continuar la sessió' }).click();
  await codeButton(page, 'Parlar sense torn').click();
  await finish(page);
  await expect(summaryRow(page, 'Parlar sense torn').first()).toHaveText('2');
});

test('interval parcial: el percentatge surt dels intervals observats', async ({ page }) => {
  await page.clock.install();
  await startFrom(page, 'tdah');
  const first = page.locator('.code-button').first();
  const name = (await first.locator('.code-button-name').textContent()) ?? '';
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  // Tres intervals més sense marcar res: 1 de 3 complets, perquè l'últim és a mitges.
  const title = page.locator('.interval-title');
  for (let i = 0; i < 3; i++) {
    const before = await title.textContent();
    while ((await title.textContent()) === before) await page.clock.runFor(1_000);
  }
  await finish(page);
  await expect(summaryRow(page, name).first()).toHaveText('1');
  await expect(summaryRow(page, name).nth(1)).toHaveText('33,3 %');
});

test('corregir un esdeveniment queda a l’historial', async ({ page }) => {
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Treballar en la tasca').click();
  await page.waitForTimeout(3100);
  await finish(page);
  await page.getByRole('button', { name: /Corregir l’esdeveniment de/ }).click();
  await page.getByLabel('Fi', { exact: true }).fill('0:01');
  await page.keyboard.press('Tab');
  await expect(page.getByText(/Modificat: Treballar en la tasca/)).toBeAttached();
  await expect(page.getByRole('row', { name: /Treballar en la tasca 0:0[01]/ })).toBeVisible();
  await page.getByLabel('Fi', { exact: true }).fill('9:99');
  await page.keyboard.press('Tab');
  await expect(page.getByText(/Escriu minuts i segons entre/)).toBeVisible();
});

test('esborrar un esdeveniment en la revisió es pot desfer', async ({ page }) => {
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Interrompre').click();
  await finish(page);
  await page.getByRole('button', { name: /Corregir l’esdeveniment de/ }).click();
  await page.getByRole('button', { name: 'Esborrar', exact: true }).click();
  await expect(page.getByText('No hi ha cap esdeveniment.')).toBeVisible();
  await page.getByRole('button', { name: 'Desfer' }).click();
  await expect(summaryRow(page, 'Interrompre').first()).toHaveText('1');
});

test('es pot introduir una sessió que ja ha passat', async ({ page }) => {
  await open(page, '#/observar?protocol=builtin:disruptives');
  await page.getByRole('radio', { name: 'Ja ha passat' }).check();
  await page.getByLabel('Data', { exact: true }).fill('2026-01-15');
  await page.getByLabel('Hora d’inici').fill('10:30');
  await page.getByRole('button', { name: 'Crear la sessió' }).click();
  await expect(page.getByText('Introduïda després')).toBeVisible();
  await page.getByRole('button', { name: 'Afegir un esdeveniment' }).click();
  await expect(page.getByRole('heading', { name: 'Corregir l’esdeveniment' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('2026, 10:30');
});

test('totes les plantilles es poden provar i acabar sense desar res', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '#/protocols');
  const slugs = await page
    .locator('a[href*="builtin:"]')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')?.split('builtin:')[1] ?? ''));
  expect(slugs).toHaveLength(10);
  for (const slug of slugs) {
    await page.goto(`/#/provar/builtin:${slug}`);
    await expect(page.locator('.recorder'), slug).toBeVisible();
    const button = page.locator('.code-button:enabled').first();
    if (await button.count()) await button.click();
    await page.getByRole('button', { name: 'Acabar' }).click();
    await expect(page.getByText('Prova acabada. No s’ha desat res.'), slug).toBeVisible();
    await page.goto('about:blank');
  }
  await open(page, '#/sessions');
  await expect(page.getByText('Encara no hi ha cap sessió')).toBeVisible();
  expect(errors).toEqual([]);
});

test('la còpia xifrada recupera la sessió en un altre dispositiu', async ({ page, browser }) => {
  await startFrom(page, 'disruptives');
  await codeButton(page, 'Interrompre').click();
  await finish(page);
  await open(page, '#/configuracio');
  await page.getByLabel('Contrasenya de la còpia (opcional)').fill('clau de prova');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Fer una còpia xifrada' }).click();
  const path = await (await download).path();

  const context = await browser.newContext({ locale: 'ca-ES' });
  const other = await context.newPage();
  await other.goto(new URL('/#/configuracio', page.url()).href);
  await other.getByLabel('Fitxer de la còpia').setInputFiles(path);
  const dialog = other.getByRole('dialog');
  await dialog.getByLabel('Contrasenya').fill('una altra');
  await dialog.getByRole('button', { name: 'Obrir' }).click();
  await expect(dialog.getByText('La contrasenya no és correcta.')).toBeVisible();
  await dialog.getByLabel('Contrasenya').fill('clau de prova');
  await dialog.getByRole('button', { name: 'Obrir' }).click();
  await expect(dialog.getByText('La còpia conté 1 cas i 1 sessió.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Fusionar' }).click();
  await expect(other.getByText('Còpia recuperada')).toBeVisible();
  await other.getByRole('navigation').getByRole('link', { name: 'Sessions' }).click();
  await other.getByRole('link', { name: /Conductes disruptives/ }).click();
  await expect(summaryRow(other, 'Interrompre').first()).toHaveText('1');
  await context.close();
});
