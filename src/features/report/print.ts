import { t } from '../../i18n';

const frames = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
  });

/** Peu de cada pàgina. El nom del cas canvia, i per això no pot ser en un fitxer d'estils. */
export function pageFooter(name: string): () => void {
  const css = (text: string) => `"${text.replace(/["\\]/g, '\\$&').replace(/\s+/g, ' ')}"`;
  const [before = '', middle = '', after = ''] = t('report.page', { n: '|', total: '|' }).split(
    '|',
  );
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`@page {
    @bottom-left { content: ${css(t('report.footer', { name }))}; font: 8pt sans-serif; color: #55615c; }
    @bottom-right { content: ${css(before)} counter(page) ${css(middle)} counter(pages) ${css(after)}; font: 8pt sans-serif; color: #55615c; }
  }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  return () => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
  };
}

/**
 * Posa el full a mida A4 i amb el text normal, espera que els gràfics es tornin a dibuixar i obre
 * la impressió. Alguns mòbils continuen llegint la pàgina després de tancar el diàleg: per això
 * no es torna a la mida de pantalla fins que la persona la toca.
 */
export async function printReport(): Promise<void> {
  const root = document.documentElement;
  const scale = root.style.fontSize;
  root.dataset.printing = '';
  root.style.fontSize = '100%';
  await frames();
  const restore = () => {
    delete root.dataset.printing;
    root.style.fontSize = scale;
    window.removeEventListener('pointerdown', restore);
    window.removeEventListener('keydown', restore);
  };
  window.addEventListener(
    'afterprint',
    () => {
      window.addEventListener('pointerdown', restore);
      window.addEventListener('keydown', restore);
    },
    { once: true },
  );
  window.print();
}
