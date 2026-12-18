/**
 * Lector del poc Markdown que fan servir els documents de docs/ que s'ensenyen a l'app: títols,
 * paràgrafs, llistes, taules, negreta i cursiva. No accepta HTML ni enllaços.
 */
export type Block =
  | { kind: 'heading'; level: 2 | 3; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'table'; header: string[]; rows: string[][] };

export interface Span {
  text: string;
  style: 'plain' | 'strong' | 'em';
}

const cells = (line: string) =>
  line
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());

export function parseMarkdown(source: string): { title: string; blocks: Block[] } {
  let title = '';
  const blocks: Block[] = [];
  for (const chunk of source.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = chunk.split('\n').filter((l) => l !== '');
    const first = lines[0];
    if (first === undefined) continue;
    const heading = /^(#{1,3}) (.+)$/.exec(first);
    if (heading?.[1] === '#') title = heading[2] ?? '';
    else if (heading)
      blocks.push({
        kind: 'heading',
        level: heading[1] === '##' ? 2 : 3,
        text: heading[2] ?? '',
      });
    else if (first.startsWith('|'))
      blocks.push({ kind: 'table', header: cells(first), rows: lines.slice(2).map(cells) });
    else if (/^(- |\d+\. )/.test(first))
      blocks.push({
        kind: 'list',
        ordered: !first.startsWith('-'),
        items: lines.map((l) => l.replace(/^(- |\d+\. )/, '')),
      });
    else blocks.push({ kind: 'text', text: lines.join(' ') });
  }
  return { title, blocks };
}

export const parseSpans = (text: string): Span[] =>
  text
    .split(/(\*\*[^*]+\*\*|_[^_]+_)/)
    .filter((part) => part !== '')
    .map((part) =>
      part.startsWith('**')
        ? { text: part.slice(2, -2), style: 'strong' }
        : part.startsWith('_') && part.length > 2
          ? { text: part.slice(1, -1), style: 'em' }
          : { text: part, style: 'plain' },
    );
