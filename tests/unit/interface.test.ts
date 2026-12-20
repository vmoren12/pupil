import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ca } from '../../src/i18n/ca';
import { t, tn } from '../../src/i18n';

const sources = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.(tsx?|css|svg)$/.test(f))
  .map((f) => ({ file: f, text: readFileSync(`src/${f}`, 'utf8') }));

describe('textos', () => {
  it('substitueix els paràmetres i fa els plurals', () => {
    expect(t('phase.item', { label: 'A2' })).toBe('Fase A2');
    expect(tn('cases.subjects', 1)).toBe('1 subjecte');
    expect(tn('cases.subjects', 0)).toBe('0 subjectes');
    expect(tn('cases.subjects', 25)).toBe('25 subjectes');
  });
  it('no en deixa cap de buit i tot plural té les dues formes', () => {
    for (const [key, text] of Object.entries(ca)) {
      expect(text.trim(), key).not.toBe('');
      if (key.endsWith('.one')) expect(ca).toHaveProperty([key.replace(/one$/, 'other')]);
    }
  });
});

describe('regles del projecte', () => {
  // © i ® són signes tipogràfics, encara que Unicode els compti entre els pictogrames.
  it('no hi ha cap emoji', () => {
    for (const { file, text } of sources)
      expect(/(?![©®])\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text), file).toBe(
        false,
      );
  });
  it('les icones declarades són les que s’inclouen, ni més ni menys', () => {
    const source = sources.find((s) => s.file.endsWith('Icon.tsx'))?.text ?? '';
    const declared = [...source.matchAll(/^ {2}\| '(\w+)'/gm)].map((m) => m[1]);
    const files = readdirSync('src/ui/icons').map((f) => f.replace('.svg', ''));
    expect(declared.sort()).toEqual(files.sort());
  });
  // Els espais de noms de l'SVG i de l'Excel semblen adreces, però no s'hi connecta mai. Els
  // enllaços que obre la persona (repositori, correu) són tots a app/links.ts.
  it('no hi ha cap adreça externa al codi', () => {
    const allowed = (file: string) => file.endsWith('.svg') || /app[\\/]links\.ts$/.test(file);
    for (const { file, text } of sources.filter((s) => !allowed(s.file)))
      expect(/https?:\/\/(?!www\.w3\.org\/|schemas\.openxmlformats\.org)/.test(text), file).toBe(
        false,
      );
  });
});
