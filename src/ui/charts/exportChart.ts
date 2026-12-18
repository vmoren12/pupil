/** Propietats que una imatge solta no pot heretar del full d'estils. */
const STYLES = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'paint-order',
  'opacity',
  'font-size',
  'font-weight',
  'font-family',
] as const;
const MARGIN = 24;
const NS = 'http://www.w3.org/2000/svg';

/** Còpia autònoma del gràfic, sempre amb el tema clar, amb el títol a sobre. */
function standalone(chart: SVGSVGElement, title: string): { svg: string; w: number; h: number } {
  const stage = document.createElement('div');
  stage.className = 'export-stage';
  stage.dataset.theme = 'light';
  const copy = chart.cloneNode(true) as SVGSVGElement;
  stage.append(copy);
  document.body.append(stage);
  try {
    for (const element of copy.querySelectorAll<SVGElement>('*')) {
      const style = getComputedStyle(element);
      for (const name of STYLES) {
        const value = style.getPropertyValue(name);
        if (value) element.setAttribute(name, value);
      }
      element.removeAttribute('class');
      element.removeAttribute('data-tip');
    }
    const u = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const head = 30 * u;
    const [w, h] = [
      chart.width.baseVal.value + MARGIN * 2,
      chart.height.baseVal.value + MARGIN * 2 + head,
    ];
    const root = document.createElementNS(NS, 'svg');
    root.setAttribute('xmlns', NS);
    root.setAttribute('width', String(w));
    root.setAttribute('height', String(h));
    root.setAttribute('viewBox', `0 0 ${String(w)} ${String(h)}`);
    const paper = document.createElementNS(NS, 'rect');
    paper.setAttribute('width', '100%');
    paper.setAttribute('height', '100%');
    paper.setAttribute('fill', '#ffffff');
    const heading = document.createElementNS(NS, 'text');
    heading.textContent = title;
    heading.setAttribute('x', String(MARGIN));
    heading.setAttribute('y', String(MARGIN + 14 * u));
    heading.setAttribute('font-size', String(15 * u));
    heading.setAttribute('font-weight', '600');
    heading.setAttribute('font-family', 'IBM Plex Sans, system-ui, sans-serif');
    const body = document.createElementNS(NS, 'g');
    body.setAttribute('transform', `translate(${String(MARGIN)} ${String(MARGIN + head)})`);
    body.append(...copy.childNodes);
    root.append(paper, heading, body);
    return { svg: new XMLSerializer().serializeToString(root), w, h };
  } finally {
    stage.remove();
  }
}

export async function chartFile(
  chart: SVGSVGElement,
  title: string,
  format: 'svg' | 'png',
): Promise<Blob> {
  const { svg, w, h } = standalone(chart, title);
  const vector = new Blob([svg], { type: 'image/svg+xml' });
  if (format === 'svg') return vector;
  const url = URL.createObjectURL(vector);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * 2);
    canvas.height = Math.round(h * 2);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No s’ha pogut crear la imatge'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
