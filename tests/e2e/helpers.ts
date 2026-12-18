import { expect, type Page } from '@playwright/test';

/** Espera que el desament automàtic hagi acabat. */
export async function saved(page: Page) {
  await expect(page.getByTestId('save-state')).toHaveAttribute('data-saving', 'false');
  // El desament comença 300 ms després de l'últim canvi.
  await page.waitForTimeout(450);
  await expect(page.getByTestId('save-state')).toHaveAttribute('data-saving', 'false');
}

export async function open(page: Page, hash: string) {
  await page.goto(`/${hash}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('.loading')).toHaveCount(0);
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

/** Tria una opció del menú «Més accions» de la capçalera. */
export async function choose(page: Page, item: string) {
  await page.getByRole('button', { name: 'Més accions' }).first().click();
  await page.getByRole('menuitem', { name: item }).click();
}

export async function loadExample(page: Page) {
  await open(page, '#/configuracio');
  await page.getByRole('button', { name: 'Carregar dades d’exemple' }).click();
  await expect(page.getByText('S’han carregat dos casos d’exemple')).toBeVisible();
}

export async function createProtocol(page: Page, name: string, codes: string[] = []) {
  await page.goto('/#/protocols/nou');
  await page.getByLabel('Nom del protocol').fill(name);
  await page.getByRole('button', { name: 'Crear el protocol' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  for (const code of codes) {
    await page.getByLabel('Nova conducta').fill(code);
    await page.keyboard.press('Enter');
    await expect(page.locator('.code-header', { hasText: code })).toBeVisible();
  }
  await saved(page);
}

export async function createCase(page: Page, name: string) {
  await page.goto('/#/casos/nou');
  await page.getByLabel('Nom del cas').fill(name);
  await page.getByRole('button', { name: 'Crear el cas' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

export const codeButton = (page: Page, name: string) =>
  page.locator('.code-button', { hasText: name });

/** Prepara una observació amb una plantilla i la comença. */
export async function startFrom(page: Page, slug: string) {
  await open(page, `#/observar?protocol=builtin:${slug}`);
  await page.getByRole('button', { name: 'Començar' }).click();
  await expect(page.locator('.recorder')).toBeVisible();
}

export async function finish(page: Page) {
  await page.getByRole('button', { name: 'Acabar' }).click();
  await expect(page.getByRole('heading', { name: 'Resum' })).toBeVisible();
}

/** Cel·les de la fila d'una conducta a la taula de resum. */
export const summaryRow = (page: Page, code: string) =>
  page
    .locator('section', { has: page.getByRole('heading', { name: 'Resum' }) })
    .getByRole('row', { name: code })
    .getByRole('cell');
