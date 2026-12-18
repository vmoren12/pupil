import { describe, expect, it } from 'vitest';
import { duplicateProtocol, validateProtocol } from '../../src/domain/protocol';
import { isTemplate, TEMPLATES } from '../../src/domain/templates';

describe('plantilles', () => {
  it.each(TEMPLATES.map((p) => [p.name, p] as const))('%s és completa', (_, p) => {
    expect(validateProtocol(p)).toEqual([]);
    expect(isTemplate(p.id)).toBe(true);
    const unique = (values: string[]) => {
      expect(new Set(values).size).toBe(values.length);
    };
    unique(p.codes.map((c) => c.abbreviation));
    unique(p.codes.map((c) => c.shortcut).filter(Boolean));
    unique(p.codes.map((c) => c.color));
    for (const c of p.codes) {
      for (const text of [c.definition, c.inclusion, c.exclusion, c.example, c.counterexample])
        expect(text.trim(), c.name).not.toBe('');
      if (c.groupId) expect(p.groups.map((g) => g.id)).toContain(c.groupId);
      if (c.replacementCodeId) expect(p.codes.map((x) => x.id)).toContain(c.replacementCodeId);
    }
  });

  it('els identificadors no es repeteixen i una còpia ja no és una plantilla', () => {
    expect(new Set(TEMPLATES.map((p) => p.id)).size).toBe(TEMPLATES.length);
    for (const p of TEMPLATES) expect(isTemplate(duplicateProtocol(p, 'Còpia').id)).toBe(false);
  });
});
