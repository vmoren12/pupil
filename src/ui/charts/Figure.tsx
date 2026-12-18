import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { t } from '../../i18n';
import { showToast } from '../../state/ui';
import { WhatMeans } from '../controls';
import { download, fileName } from '../download';
import { Icon } from '../Icon';
import { Menu, type MenuItem } from '../Menu';
import { chartFile } from './exportChart';
import { Legend, type LegendItem } from './Chart';

export interface DataTable {
  columns: string[];
  rows: string[][];
}

interface FigureScope {
  /** A l'informe no hi ha botons, i les taules surten o no segons l'opció triada. */
  report: boolean;
  tables: boolean;
  /** Figures que ja són a l'informe del cas. */
  included: string[];
  onInclude?: ((id: string) => void) | undefined;
}
export const FigureContext = createContext<FigureScope>({
  report: false,
  tables: false,
  included: [],
});

export function FigureTable({ caption, table }: { caption: string; table: DataTable }) {
  return (
    <div
      className="table-scroll"
      role="region"
      aria-label={t('figure.tableOf', { title: caption })}
      // Una taula ampla s'ha de poder desplaçar amb el teclat.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
    >
      <table className="data-table">
        <thead>
          <tr>
            {table.columns.map((c, i) => (
              <th key={i} scope="col" className={i > 0 ? 'number-cell' : undefined}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={j} className="number-cell">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Resultat amb la seva lectura: el títol diu què s'ha trobat, la frase en dona les xifres i
 * «Què vol dir?» explica la mesura. Tot gràfic té una taula amb les mateixes dades.
 */
export function Figure({
  id,
  title,
  text,
  help,
  warning,
  legend,
  table,
  children,
}: {
  /** Identificador estable: és el que es desa a l'informe. */
  id: string;
  title: string;
  text?: string | undefined;
  help?: string;
  warning?: string | undefined;
  legend?: LegendItem[];
  table: DataTable;
  /** El gràfic; sense gràfic, es mostra la taula. */
  children?: ReactNode;
}) {
  const heading = useId();
  const { report, tables, included, onInclude } = useContext(FigureContext);
  const [open, setOpen] = useState(false);
  const inReport = included.includes(id);
  // A l'informe, les figures són dins d'un apartat que ja té títol.
  const Heading = report ? 'h3' : 'h2';

  const save = async (format: 'svg' | 'png') => {
    const figure = document.getElementById(heading)?.closest('.figure');
    const chart = figure?.querySelector<SVGSVGElement>('svg.chart');
    if (!chart) return;
    download(await chartFile(chart, title, format), `${fileName(title)}.${format}`);
    showToast(t('figure.saved'));
  };
  const items: MenuItem[] = [];
  if (onInclude)
    items.push({
      icon: inReport ? 'remove' : 'description',
      label: t(inReport ? 'figure.exclude' : 'figure.include'),
      run: () => {
        onInclude(id);
      },
    });
  if (children)
    items.push(
      { icon: 'image', label: t('figure.png'), run: () => void save('png') },
      { icon: 'image', label: t('figure.svg'), run: () => void save('svg') },
    );
  const showTable = !children || (report ? tables : open);

  return (
    <section className="figure" aria-labelledby={heading} data-figure={id}>
      <header className="figure-head">
        <Heading id={heading}>{title}</Heading>
        {!report && (
          <div className="actions">
            {inReport && <span className="tag">{t('figure.included')}</span>}
            {children && (
              <button
                type="button"
                className="icon-button"
                aria-pressed={open}
                aria-label={t('figure.table')}
                title={t('figure.table')}
                onClick={() => {
                  setOpen(!open);
                }}
              >
                <Icon name="table" />
              </button>
            )}
            {items.length > 0 && <Menu items={items} />}
          </div>
        )}
      </header>
      {text && <p className="figure-text">{text}</p>}
      {warning && (
        <p className="message">
          <Icon name="warning" />
          <span>{warning}</span>
        </p>
      )}
      {legend && <Legend items={legend} />}
      {children}
      {showTable && <FigureTable caption={title} table={table} />}
      {help && !report && (
        <WhatMeans>
          <p>{help}</p>
        </WhatMeans>
      )}
    </section>
  );
}
