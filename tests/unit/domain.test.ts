import { describe, expect, it } from 'vitest';
import {
  createPhase,
  currentPhase,
  nextCaseName,
  nextPhase,
  nextRole,
  nextSubjectCode,
  phaseIssues,
  phaseTimeline,
  createSubject,
} from '../../src/domain/case';
import { newId } from '../../src/domain/id';
import { METHOD_GROUPS, defaultMethod } from '../../src/domain/methods';
import { looksLikeRealName } from '../../src/domain/privacy';
import {
  abbreviate,
  createCode,
  createProtocol,
  duplicateProtocol,
  suggestShortcut,
  validateProtocol,
} from '../../src/domain/protocol';
import { matches } from '../../src/domain/search';
import type { MethodId, Phase, Protocol } from '../../src/domain/types';

const phase = (label: string, start: string | null, end: string | null): Phase => ({
  ...createPhase('cas', label, label),
  start,
  end,
});

function protocolWith(names: string[], method: MethodId = 'mixed'): Protocol {
  const p = createProtocol('Prova', method);
  for (const n of names)
    p.codes.push({ ...createCode(n, p.codes, method), definition: 'Definida.' });
  return p;
}

describe('identificadors', () => {
  it('són UUID v4 també sense randomUUID', () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(newId()).toMatch(uuid);
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    expect(newId()).toMatch(uuid);
    Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true });
  });
});

describe('abreviatures i tecles', () => {
  it('fa servir les inicials de les paraules amb contingut', () => {
    expect(abbreviate('Aixecar-se sense permís')).toBe('AP');
    expect(abbreviate('Parlar')).toBe('PAR');
    expect(abbreviate('Èxit')).toBe('EXI');
    expect(abbreviate('Fora de tasca motora molt llarga')).toBe('FTMM');
  });
  it('mai repeteix una abreviatura ni passa de 4 caràcters', () => {
    expect(abbreviate('Parlar', ['PAR'])).toBe('PAR2');
    expect(abbreviate('Fora tasca motora molt', ['FTMM', 'FTM2'])).toBe('FTM3');
  });
  it('no falla amb noms buits o només amb partícules', () => {
    expect(abbreviate('')).toBe('');
    expect(abbreviate('de la')).toBe('DL');
  });
  it('proposa la primera lletra lliure i, si no en queden, res', () => {
    expect(suggestShortcut('Parlar', [])).toBe('p');
    expect(suggestShortcut('Parlar', ['p', 'a'])).toBe('r');
    expect(suggestShortcut('Aa', ['a'])).toBe('1');
    expect(suggestShortcut('Parlar', [...'abcdefghijklmnopqrstuvwxyz0123456789'])).toBe('');
  });
});

describe('protocols', () => {
  it('un protocol complet no té incidències', () => {
    expect(validateProtocol(protocolWith(['Parlar', 'Aixecar-se']))).toEqual([]);
  });
  it('exigeix nom i codis, menys als mètodes que no en necessiten', () => {
    const types = (p: Protocol) => validateProtocol(p).map((i) => i.type);
    expect(types(createProtocol(' ', 'mixed'))).toEqual(['noName', 'noCodes']);
    expect(types(createProtocol('Diari', 'abcNarrative'))).toEqual([]);
  });
  it('detecta noms i tecles repetits sense distingir accents ni majúscules', () => {
    const p = protocolWith(['Crit', 'Sortir']);
    const [first, second] = p.codes;
    if (!first || !second) throw new Error('falten codis');
    second.name = 'CRÍT';
    second.shortcut = first.shortcut;
    expect(validateProtocol(p).map((i) => i.type)).toEqual(['duplicateName', 'duplicateShortcut']);
  });
  it('no dona per repetides dues tecles buides', () => {
    const p = protocolWith(['Crit', 'Sortir']);
    for (const c of p.codes) c.shortcut = '';
    expect(validateProtocol(p)).toEqual([]);
  });
  it('avisa a partir de 13 codis, no amb 12', () => {
    const names = Array.from({ length: 13 }, (_, i) => `Conducta ${String(i)}`);
    expect(validateProtocol(protocolWith(names.slice(1)))).toEqual([]);
    expect(validateProtocol(protocolWith(names))).toEqual([
      { type: 'tooManyCodes', level: 'warning', value: '13' },
    ]);
  });
  it('avisa quan el tipus de codi no encaixa amb el mètode', () => {
    const p = protocolWith(['Seure'], 'duration');
    expect(p.codes[0]?.kind).toBe('state');
    expect(validateProtocol(p)).toEqual([]);
    expect(validateProtocol({ ...p, method: defaultMethod('event') })[0]?.type).toBe(
      'stateInEvent',
    );
  });
  it('duplicar renova els identificadors i conserva les referències internes', () => {
    const p = protocolWith(['Interrompre', 'Demanar torn']);
    const [problem, alternative] = p.codes;
    if (!problem || !alternative) throw new Error('falten codis');
    problem.replacementCodeId = alternative.id;
    p.modifiers.push({ id: newId(), name: 'Intensitat', values: ['1'], codeIds: [problem.id] });
    const copy = duplicateProtocol(p, 'Còpia');
    const [a, b] = copy.codes;
    expect(copy.id).not.toBe(p.id);
    expect(a?.id).not.toBe(problem.id);
    expect(a?.replacementCodeId).toBe(b?.id);
    expect(copy.modifiers[0]?.codeIds).toEqual([a?.id]);
    expect(problem.replacementCodeId).toBe(alternative.id);
  });
  it('els paràmetres per defecte no es comparteixen entre protocols', () => {
    expect(defaultMethod('momentary').params).not.toBe(defaultMethod('momentary').params);
  });
  it('tots els mètodes són al selector, un sol cop', () => {
    const ids = METHOD_GROUPS.flatMap((g) => [...g.methods]);
    expect(new Set(ids).size).toBe(13);
    expect(ids).toHaveLength(13);
  });
});

describe('casos', () => {
  it('numera a partir del més alt', () => {
    expect(nextSubjectCode([])).toBe('A01');
    expect(nextSubjectCode(['A01', 'A07', 'X99'])).toBe('A08');
    expect(nextSubjectCode(['A99'])).toBe('A100');
    expect(nextCaseName(['Cas 02', 'Cas 3r B'])).toBe('Cas 03');
  });
  it('el primer alumne és focal i els altres, de comparació', () => {
    expect(nextRole('student', [])).toBe('focal');
    expect(nextRole('student', [createSubject('c', 'A01', 'focal')])).toBe('comparison');
    expect(nextRole('class', [])).toBe('group');
  });
  it('proposa fases A-B-A-B', () => {
    expect([0, 1, 2, 3, 4].map((n) => nextPhase(n).label)).toEqual(['A', 'B', 'A2', 'B2', 'A3']);
    expect([0, 1, 2].map((n) => nextPhase(n).kind)).toEqual([
      'baseline',
      'intervention',
      'withdrawal',
    ]);
  });
});

describe('fases', () => {
  it('assenyala dates invertides i encavalcaments', () => {
    const a = phase('A', '2026-10-01', '2026-10-10');
    const b = phase('B', '2026-10-10', null);
    const wrong = phase('X', '2026-11-10', '2026-11-01');
    const issues = phaseIssues([b, a, wrong]);
    expect(issues.get(a.id)).toBeUndefined();
    expect(issues.get(b.id)).toBe('overlap');
    expect(issues.get(wrong.id)).toBe('endBeforeStart');
  });
  it('detecta una fase continguda dins d’una altra de més llarga', () => {
    const long = phase('A', '2026-01-01', '2026-03-31');
    const inner = phase('B', '2026-01-10', '2026-01-20');
    const late = phase('C', '2026-02-01', null);
    expect([...phaseIssues([long, inner, late]).keys()]).toEqual([inner.id, late.id]);
  });
  it('una fase oberta seguida d’una altra no és un encavalcament', () => {
    expect(phaseIssues([phase('A', '2026-10-01', null), phase('B', '2026-10-10', null)]).size).toBe(
      0,
    );
  });
  it('troba la fase actual, amb els extrems inclosos', () => {
    const a = phase('A', '2026-10-01', '2026-10-10');
    const b = phase('B', '2026-10-11', null);
    expect(currentPhase([a, b], '2026-10-10')).toBe(a);
    expect(currentPhase([a, b], '2026-10-11')).toBe(b);
    expect(currentPhase([a, b], '2026-09-30')).toBeUndefined();
    expect(currentPhase([phase('A', null, null)], '2026-10-10')).toBeUndefined();
  });
  it('reparteix la línia de temps segons els dies', () => {
    // A: de l'1 al 10 (10 dies). B: de l'11 fins avui, dia 40 (30 dies). Total: 40 dies.
    const spans = phaseTimeline(
      [phase('B', '2026-10-11', null), phase('A', '2026-10-01', '2026-10-10')],
      '2026-11-09',
    );
    expect(spans.map((s) => [s.phase.label, s.offset, s.width])).toEqual([
      ['A', 0, 0.25],
      ['B', 0.25, 0.75],
    ]);
  });
  it('admet cap fase, una fase d’un dia i una de futura', () => {
    expect(phaseTimeline([], '2026-10-01')).toEqual([]);
    const one = phaseTimeline([phase('A', '2026-10-01', '2026-10-01')], '2026-10-01');
    expect(one[0]).toMatchObject({ offset: 0, width: 1 });
    const future = phaseTimeline([phase('A', '2027-01-01', null)], '2026-10-01');
    expect(future[0]).toMatchObject({ offset: 0, width: 1 });
  });
});

describe('privadesa i cerca', () => {
  it('reconeix noms probables i deixa passar els codis', () => {
    for (const name of ['Maria', 'Cas de la Júlia', 'Rut Puig', 'Pau G.'])
      expect(looksLikeRealName(name), name).toBe(true);
    for (const code of ['A01', 'Cas 01', 'Cas 3r B', 'P5 grup 2', 'Grup classe', ''])
      expect(looksLikeRealName(code), code).toBe(false);
  });
  it('cerca sense accents, per paraules', () => {
    expect(matches('matematiques pati', 'Pati i Matemàtiques')).toBe(true);
    expect(matches('', 'res')).toBe(true);
    expect(matches('zzz', 'res')).toBe(false);
  });
});
