import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  choose,
  codeButton,
  createCase,
  createProtocol,
  finish,
  loadExample,
  open,
  saved,
  startFrom,
  tab,
} from './helpers';

interface Screen {
  name: string;
  hash: string;
  /** Què cal fer un cop oberta la pantalla. */
  act?: (page: Page) => Promise<void>;
}

const tryTemplate = (slug: string): Screen => ({
  name: `provar ${slug}`,
  hash: `#/provar/builtin:${slug}`,
});

const tabs = (name: string, hash: string, labels: string[]): Screen[] =>
  labels.map((label) => ({
    name: `${name}, ${label}`,
    hash,
    act: async (page) => {
      await tab(page, label);
      if (label === 'Codis') await page.locator('.code-header').first().click();
      if (label === 'Detalls') {
        await page.getByRole('button', { name: 'Afegir un modificador' }).click();
        await page.getByRole('button', { name: 'Afegir una variable' }).click();
      }
    },
  }));

/** Omple l'app i torna totes les pantalles, amb les pestanyes i els plafons oberts. */
async function populate(page: Page): Promise<Screen[]> {
  await createProtocol(page, 'Conductes disruptives a l’aula', [
    'Aixecar-se sense permís',
    'Treballar en la tasca',
  ]);
  await page.getByRole('button', { name: 'Afegir un grup' }).click();
  await saved(page);
  const protocol = new URL(page.url()).hash;

  await createCase(page, 'Cas 07');
  const entity = new URL(page.url()).hash;
  await tab(page, 'Fases');
  for (const [i, [from, to]] of (
    [
      ['2026-10-01', '2026-10-21'],
      ['2026-10-22', '2026-11-30'],
    ] as const
  ).entries()) {
    await page.getByRole('button', { name: 'Afegir una fase' }).click();
    await page.getByLabel('Inici', { exact: true }).nth(i).fill(from);
    await page.getByLabel('Fi', { exact: true }).nth(i).fill(to);
  }
  await saved(page);

  await startFrom(page, 'disruptives');
  await codeButton(page, 'Treballar en la tasca').click();
  await codeButton(page, 'Interrompre').click();
  await page.waitForTimeout(1100);
  await finish(page);
  const session = new URL(page.url()).hash;

  await createCase(page, 'Cas per esborrar');
  await choose(page, 'Esborrar el cas');
  await page.getByRole('dialog').getByRole('button', { name: 'Esborrar el cas' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Casos' })).toBeVisible();

  await loadExample(page);
  const analysis = (id: string, tabs: string[]): Screen[] =>
    tabs.map((name) => ({
      name: `anàlisi, ${name}`,
      hash: `#/analisi?cas=exemple-${id}`,
      act: async (p) => {
        const expert = p.getByRole('switch', { name: 'Mode expert' });
        if (!(await expert.isChecked())) await p.locator('.switch', { has: expert }).click();
        await tab(p, name);
      },
    }));

  return [
    { name: 'inici', hash: '#/' },
    ...analysis('alumne', ['Resum', 'Evolució', 'Funcional', 'Seqüències', 'Acord']),
    ...analysis('alumne', ['Seqüències']).map(({ act, ...screen }) => ({
      ...screen,
      name: 'mapa amb una conducta triada',
      act: async (p: Page) => {
        await act?.(p);
        await p.locator('.map-node').first().click();
      },
    })),
    ...analysis('alumne', ['Seqüències']).map(({ act, ...screen }) => ({
      ...screen,
      name: 'mapa amb el detall minimitzat',
      act: async (p: Page) => {
        await act?.(p);
        await p.getByRole('button', { name: 'Minimitzar el detall' }).click();
      },
    })),
    ...analysis('pati', ['Resum', 'Grup']),
    { name: 'informe', hash: '#/casos/exemple-alumne/informe' },
    {
      name: 'exportar',
      hash: '#/casos/exemple-alumne',
      act: (p) => choose(p, 'Exportar'),
    },
    { name: 'importar protocol', hash: '#/protocols/importar' },
    { name: 'importar sessions', hash: '#/sessions/importar' },
    { name: 'guia', hash: '#/ajuda' },
    { name: 'mètode', hash: '#/ajuda/metode' },
    { name: 'preparar', hash: '#/observar?protocol=builtin:pati' },
    { name: 'sessions', hash: '#/sessions' },
    { name: 'sessió', hash: session },
    {
      name: 'correcció',
      hash: session,
      act: (p) =>
        p
          .getByRole('button', { name: /Corregir l’esdeveniment de/ })
          .first()
          .click(),
    },
    { name: 'casos', hash: '#/casos' },
    { name: 'nou cas', hash: '#/casos/nou' },
    ...tabs('cas', entity, ['Sessions', 'Subjectes', 'Fases', 'Dades']),
    { name: 'protocols', hash: '#/protocols' },
    { name: 'nou protocol', hash: '#/protocols/nou' },
    { name: 'plantilla', hash: '#/protocols/builtin:disruptives' },
    ...tabs('protocol', protocol, ['Codis', 'Mètode', 'Detalls', 'ABC']),
    { name: 'configuració', hash: '#/configuracio' },
    { name: 'paperera', hash: '#/configuracio/paperera' },
    { name: 'privadesa', hash: '#/configuracio/privadesa' },
    ...['disruptives', 'implicacio', 'pati', 'grup-tasca', 'funcional', 'tdah'].map(tryTemplate),
    {
      ...tryTemplate('escalada'),
      name: 'detalls en registrar',
      act: async (p) => {
        await p.locator('.code-button').first().click();
        await p.getByRole('button', { name: 'Detalls' }).click();
      },
    },
  ];
}

/** Obre la pantalla de zero, perquè no hi quedi res obert de l'anterior. */
async function show(page: Page, { hash, act }: Screen) {
  await page.goto('about:blank');
  await open(page, hash);
  await act?.(page);
}

/** Desa unes preferències (la resta, les de per defecte) i torna a carregar l'app. */
async function setPreferences(page: Page, state: Record<string, unknown>) {
  await page.goto('/');
  await page.evaluate((s) => {
    localStorage.setItem('pupil-preferencies', JSON.stringify({ state: s, version: 2 }));
  }, state);
  await page.reload();
}

async function violations(page: Page) {
  const { violations: found } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return found.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

// Cada tema es reparteix en dues proves que es poden passar alhora: juntes, miren totes les pantalles.
for (const [theme, part] of [
  ['light', 0],
  ['light', 1],
  ['dark', 0],
  ['dark', 1],
] as const) {
  test(`cap error d’axe, tema ${theme}, part ${String(part + 1)} de 2`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    // El tema per defecte és el clar, sigui quin sigui el del sistema.
    await setPreferences(page, { theme });
    const problems: string[] = [];
    const check = async (name: string) => {
      problems.push(...(await violations(page)).map((v) => `${name}: ${v}`));
    };
    await check('inici buit');
    const screens = await populate(page);
    for (const screen of screens.filter((_, i) => i % 2 === part)) {
      await show(page, screen);
      await check(screen.name);
    }
    if (part === 0) {
      expect(problems).toEqual([]);
      return;
    }
    await open(page, '#/protocols/nou');
    await page.getByRole('combobox').click();
    await check('desplegable obert');
    await startFrom(page, 'disruptives');
    await codeButton(page, 'Interrompre').click();
    await codeButton(page, 'Parlar sense torn').click();
    await page
      .locator('.recorder-foot')
      .getByRole('button', { name: /Detalls/ })
      .click();
    await page.getByRole('button', { name: 'Registre anterior' }).click();
    await check('registre amb l’historial obert');
    await finish(page);
    await open(page, '#/configuracio');
    await page.getByRole('button', { name: 'Esborrar totes les dades' }).click();
    await check('diàleg');
    expect(problems).toEqual([]);
  });
}

// Els altres colors principals, en menys pantalles: els que fan servir més l'accent.
for (const { accent, theme, look } of [
  { accent: 'coral', theme: 'light', look: 'soft' },
  { accent: 'coral', theme: 'dark', look: 'soft' },
  { accent: 'coral', theme: 'light', look: 'classic' },
  { accent: 'turquoise', theme: 'light', look: 'soft' },
  { accent: 'turquoise', theme: 'dark', look: 'soft' },
  { accent: 'turquoise', theme: 'light', look: 'classic' },
] as const) {
  test(`cap error d’axe amb el color ${accent}, tema ${theme}, estil ${look}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setPreferences(page, { accent, theme, look, welcomed: true });
    await loadExample(page);
    const problems: string[] = [];
    for (const hash of [
      '#/',
      '#/configuracio',
      '#/protocols/builtin:disruptives',
      '#/analisi?cas=exemple-alumne',
      '#/provar/builtin:disruptives',
    ]) {
      await page.goto('about:blank');
      await open(page, hash);
      problems.push(...(await violations(page)).map((v) => `${hash}: ${v}`));
    }
    expect(problems).toEqual([]);
  });
}

for (const [width, height] of [
  [360, 740],
  [768, 1024],
  [1024, 768],
  [1366, 768],
] as const) {
  test(`res no desborda a ${String(width)} px, tampoc amb el text al 200%`, async ({ page }) => {
    test.setTimeout(240_000);
    const screens = await populate(page);
    await page.setViewportSize({ width, height });
    const problems: string[] = [];
    for (const scale of [100, 200]) {
      await open(page, '#/');
      await page.evaluate((textScale) => {
        localStorage.setItem(
          'pupil-preferencies',
          JSON.stringify({ state: { theme: 'light', textScale }, version: 2 }),
        );
      }, scale);
      for (const screen of screens) {
        await show(page, screen);
        const found = await page.evaluate(() => {
          const limit = document.documentElement.clientWidth;
          // El que és dins d'una zona amb desplaçament propi pot ser més ample.
          const scrolls = (e: Element): boolean => {
            for (let p = e.parentElement; p; p = p.parentElement)
              if (getComputedStyle(p).overflowX !== 'visible') return true;
            return false;
          };
          const out = [...document.querySelectorAll('main *, .nav a *')]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && (r.right > limit + 1 || r.left < -1) && !scrolls(e);
            })
            .map((e) => `${e.tagName}.${e.getAttribute('class') ?? ''}`)
            .slice(0, 3);
          const extra = document.documentElement.scrollWidth - limit;
          return extra > 0 ? [...out, `+${String(extra)} px`] : out;
        });
        if (found.length > 0)
          problems.push(`${String(scale)}% ${screen.name}: ${found.join(', ')}`);
      }
    }
    expect(problems).toEqual([]);
  });
}

/** Controls visibles més baixos que el mínim. */
const tooSmall = (page: Page, selector: string, minimum: number) =>
  page.locator(selector).evaluateAll(
    (nodes, min) =>
      nodes
        .map((n) => ({ n, height: n.getBoundingClientRect().height }))
        .filter(({ height }) => height > 0 && height < min - 0.5)
        .map(({ n, height }) => `${n.className} ${n.textContent} ${String(height)}`),
    minimum,
  );

const CONTROLS =
  '.button, .icon-button:not(.number *), .nav a, .list-row, .code-header, .select, .segmented, .number, .field > input';
const RECORDING = '.code-button, .pad-toggle, .recorder-foot .button';

test('amb els dits, cap control fa menys de 44 px i els de registre en fan 56', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    locale: 'ca-ES',
    ...(baseURL ? { baseURL } : {}),
  });
  const page = await context.newPage();
  const problems: string[] = [];
  for (const screen of await populate(page)) {
    await show(page, screen);
    const small = [
      ...(await tooSmall(page, CONTROLS, 44)),
      ...(await tooSmall(page, RECORDING, 56)),
    ];
    problems.push(...small.map((p) => `${screen.name}: ${p}`));
  }
  expect(problems).toEqual([]);
  await context.close();
});

test('amb ratolí, els controls són compactes però fan almenys 32 px', async ({ page }) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  for (const screen of await populate(page)) {
    await show(page, screen);
    problems.push(...(await tooSmall(page, CONTROLS, 32)).map((p) => `${screen.name}: ${p}`));
  }
  expect(problems).toEqual([]);
});
