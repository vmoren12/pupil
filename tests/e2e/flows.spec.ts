import { expect, test } from '@playwright/test';
import {
  choose,
  codeButton,
  createCase,
  createProtocol,
  open,
  saved,
  startFrom,
  tab,
} from './helpers';

test('adaptar una plantilla en crea una còpia editable i no toca l’original', async ({ page }) => {
  await open(page, '#/protocols');
  await page.getByRole('link', { name: /Interacció entre iguals al pati/ }).click();
  await page.getByRole('button', { name: 'Adaptar' }).click();
  await tab(page, 'Mètode');
  await page.getByLabel('Nom del protocol').fill('El nostre pati');
  await saved(page);
  await open(page, '#/protocols');
  await expect(page.getByRole('link', { name: /El nostre pati/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Interacció entre iguals al pati/ })).toBeVisible();
});

test('esborrar un grup es pot desfer, amb els codis que en formaven part', async ({ page }) => {
  await createProtocol(page, 'Aula', ['Dins de la tasca', 'Fora de la tasca']);
  await page.getByRole('button', { name: 'Afegir un grup' }).click();
  await page.getByLabel('Nom del grup').fill('Implicació');
  // Els interruptors expliquen què fan.
  await expect(page.getByRole('switch', { name: 'Només una alhora' })).toHaveAccessibleDescription(
    /la que durava s’acaba sola/,
  );
  // «Sempre n’hi ha una» sempre es veu; sense l'altre, no canvia i diu què cal fer.
  const always = page.getByRole('switch', { name: 'Sempre n’hi ha una' });
  await page.getByRole('switch', { name: 'Només una alhora' }).uncheck();
  await expect(always).toHaveAttribute('aria-disabled', 'true');
  await always.click({ force: true });
  await expect(page.getByText('primer cal activar «Només una alhora»')).toBeVisible();
  await expect(always).not.toBeChecked();
  await page.getByRole('switch', { name: 'Només una alhora' }).check();
  await always.check();
  await page.locator('.code-header', { hasText: 'Fora de la tasca' }).click();
  const group = page.getByRole('combobox', { name: 'Grup' });
  await group.click();
  await page.getByRole('option', { name: 'Implicació' }).click();
  await expect(group).toContainText('Implicació');

  await page.getByRole('button', { name: 'Esborrar Implicació' }).click();
  await expect(page.getByLabel('Nom del grup')).toHaveCount(0);
  // Sense cap grup, el camp de la conducta desapareix.
  await expect(group).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfer' }).click();
  await expect(page.getByLabel('Nom del grup')).toHaveValue('Implicació');
  await expect(page.getByRole('switch', { name: 'Sempre n’hi ha una' })).toBeChecked();
  await expect(group).toContainText('Implicació');
  await saved(page);
  await page.reload();
  await expect(page.getByLabel('Nom del grup')).toHaveValue('Implicació');
});

test('el desplegable es fa servir amb el teclat i amb el ratolí', async ({ page }) => {
  await open(page, '#/protocols/nou');
  const select = page.getByRole('combobox', { name: 'Mètode de registre' });
  await select.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(select).toBeFocused();
  // Escriure les primeres lletres hi porta, com en un desplegable del sistema.
  await page.keyboard.press('Enter');
  await page.keyboard.type('escom');
  await page.keyboard.press('Enter');
  await expect(select).toContainText('Escombrat');
  await select.click();
  await page.getByRole('option', { name: /^Durada/ }).click();
  await expect(select).toContainText('Durada');
  await expect(list).toBeHidden();
});

test('la revisió del protocol porta al codi amb el problema', async ({ page }) => {
  await createProtocol(page, 'Aula', ['Parlar', 'Seure']);
  const header = (name: string) => page.locator('.code-header', { hasText: name });
  await header('Seure').click();
  await page.getByLabel('Tecla').fill('p');
  await expect(page.getByText('La tecla p està assignada a més d’un codi.')).toBeVisible();
  await header('Seure').click();
  await page.getByRole('button', { name: '«Parlar» no té definició operativa.' }).click();
  await expect(header('Parlar')).toBeFocused();
  await expect(header('Parlar')).toHaveAttribute('aria-expanded', 'true');
});

test('esborrar un codi es pot desfer i torna al mateix lloc', async ({ page }) => {
  await createProtocol(page, 'Aula', ['Primer', 'Segon', 'Tercer']);
  await page.getByRole('button', { name: 'Accions de Segon' }).click();
  await page.getByRole('menuitem', { name: 'Esborrar el codi' }).click();
  await expect(page.locator('.code-name')).toHaveText(['Primer', 'Tercer']);
  await page.getByRole('button', { name: 'Desfer' }).click();
  await expect(page.locator('.code-name')).toHaveText(['Primer', 'Segon', 'Tercer']);
  await saved(page);
  await page.reload();
  await expect(page.locator('.code-name')).toHaveText(['Primer', 'Segon', 'Tercer']);
});

test('esborrar un cas demana confirmació, va a la paperera i es recupera', async ({ page }) => {
  await createCase(page, 'Cas 77');
  await choose(page, 'Esborrar el cas');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await choose(page, 'Esborrar el cas');
  await page.getByRole('dialog').getByRole('button', { name: 'Esborrar el cas' }).click();
  await expect(page.getByText('Encara no hi ha cap cas')).toBeVisible();
  await page.goto('/#/configuracio/paperera');
  await page.getByRole('button', { name: 'Recuperar Cas 77' }).click();
  await expect(page.getByText('La paperera és buida')).toBeVisible();
  await page.goto('/#/casos');
  await expect(page.getByRole('link', { name: /Cas 77.*1 subjecte/ })).toBeVisible();
});

test('duplicar un protocol en crea un d’independent', async ({ page }) => {
  await createProtocol(page, 'Original', ['Parlar']);
  await choose(page, 'Duplicar');
  await expect(page.getByRole('heading', { level: 1, name: 'Original (còpia)' })).toBeVisible();
  await tab(page, 'Mètode');
  await page.getByLabel('Nom del protocol').fill('Derivat');
  await saved(page);
  await page.goto('/#/protocols');
  await expect(page.getByRole('link', { name: /Original/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Derivat/ })).toBeVisible();
});

test('avisa si un codi sembla un nom real, sense bloquejar', async ({ page }) => {
  await createCase(page, 'Cas 01');
  await tab(page, 'Subjectes');
  await page.getByLabel('Codi', { exact: true }).fill('Júlia');
  await expect(page.getByText('Sembla un nom real.')).toBeVisible();
  await saved(page);
  await page.reload();
  await tab(page, 'Subjectes');
  await expect(page.getByLabel('Codi', { exact: true })).toHaveValue('Júlia');
});

test('el tema es canvia a la configuració i esborrar-ho tot exigeix escriure la paraula', async ({
  page,
}) => {
  await createCase(page, 'Cas 01');
  // El tema només es canvia a la configuració: ni al menú lateral ni a la barra de dalt.
  await expect(page.getByRole('radio', { name: 'Fosc' })).toHaveCount(0);
  await expect(page.getByRole('navigation')).toContainText('Víctor Moreno');
  await page.goto('/#/configuracio');
  await page.getByRole('main').getByRole('radio', { name: 'Fosc' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/#/configuracio');
  await page.getByRole('button', { name: 'Esborrar totes les dades' }).click();
  const dialog = page.getByRole('dialog');
  const confirm = dialog.getByRole('button', { name: 'Esborrar totes les dades' });
  await expect(confirm).toBeDisabled();
  await dialog.getByRole('textbox').fill('esborrar');
  await confirm.click();
  await expect(page.getByText('S’han esborrat totes les dades')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/#/casos');
  await expect(page.getByText('Encara no hi ha cap cas')).toBeVisible();
});

test('una adreça que no existeix ofereix una sortida', async ({ page }) => {
  for (const hash of ['registre/no', 'provar/no', 'protocols/no', 'sessions/no', 'casos/no']) {
    await page.goto(`/#/${hash}`);
    await expect(page.getByRole('heading', { name: 'No s’ha trobat' }), hash).toBeVisible();
    await page.goto('about:blank');
  }
  await page.goto('/#/casos/no');
  await page.getByRole('link', { name: 'Anar a Inici' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Inici' })).toBeVisible();
});

test('les pestanyes segueixen el patró de teclat', async ({ page }) => {
  await createCase(page, 'Cas 01');
  await page.getByRole('tab', { name: /Sessions/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Subjectes/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Dades' })).toBeFocused();
});

test('a importar, la finestra de la IA explica els passos i copia el prompt', async ({ page }) => {
  await open(page, '#/protocols/importar');
  await page.getByRole('button', { name: 'Veure com fer-ho' }).click();
  const dialog = page.getByRole('dialog', { name: 'Adaptar una graella amb IA' });
  await expect(dialog.getByRole('listitem')).toHaveCount(4);
  // El prompt no es mostra: només es copia.
  await expect(dialog).not.toContainText('pupil-protocol');
  await dialog.getByRole('button', { name: 'Copiar el prompt' }).click();
  await expect(page.getByText('Prompt copiat')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('a configuració hi ha on enviar suggeriments i errors, amb la versió', async ({ page }) => {
  await open(page, '#/configuracio');
  const github = page.getByRole('link', { name: /Escriure-ho a GitHub/ });
  await expect(github).toHaveAttribute(
    'href',
    /github\.com\/vmoren12\/pupil\/issues\/new\?title=PUPIL/,
  );
  await expect(github).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: /Enviar un correu/ })).toHaveAttribute(
    'href',
    /^mailto:moreno\.delatorre@gmail\.com\?subject=PUPIL/,
  );
  await expect(page.getByRole('button', { name: 'Copiar l’adreça de correu' })).toBeVisible();
});

test('les conductes amb durada es distingeixen al registre', async ({ page }) => {
  await startFrom(page, 'disruptives');
  await expect(codeButton(page, 'Treballar en la tasca')).toHaveAccessibleName(/amb durada/);
  await expect(
    codeButton(page, 'Treballar en la tasca').locator('.code-button-kind'),
  ).toBeVisible();
  await expect(codeButton(page, 'Interrompre').locator('.code-button-kind')).toHaveCount(0);
});
