import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseMarkdown, parseSpans } from '../../src/features/help/markdown';

const docs = ['GUIA', 'METODOLOGIA'].map((name) => ({
  name,
  ...parseMarkdown(readFileSync(`docs/${name}.md`, 'utf8')),
}));

describe('ajuda', () => {
  it('separa negreta i cursiva del text', () => {
    expect(parseSpans('Un **punt** i una _cursiva_.')).toEqual([
      { text: 'Un ', style: 'plain' },
      { text: 'punt', style: 'strong' },
      { text: ' i una ', style: 'plain' },
      { text: 'cursiva', style: 'em' },
      { text: '.', style: 'plain' },
    ]);
  });

  it.each(docs)('$name només fa servir el que l’app sap ensenyar', ({ title, blocks }) => {
    expect(title).not.toBe('');
    expect(blocks.length).toBeGreaterThan(20);
    const texts = blocks.flatMap((b) =>
      b.kind === 'list' ? b.items : b.kind === 'table' ? [...b.header, ...b.rows.flat()] : [b.text],
    );
    for (const text of texts.flatMap((x) => parseSpans(x).map((s) => s.text)))
      expect(text).not.toMatch(/\*\*|__|`|^#|\]\(|https?:/);
    for (const b of blocks)
      if (b.kind === 'table') for (const row of b.rows) expect(row).toHaveLength(b.header.length);
  });

  it('els títols de cada document són únics: l’índex hi salta pel text', () => {
    for (const { blocks } of docs) {
      const titles = blocks.flatMap((b) => (b.kind === 'heading' && b.level === 2 ? [b.text] : []));
      expect(new Set(titles).size).toBe(titles.length);
    }
  });
});
