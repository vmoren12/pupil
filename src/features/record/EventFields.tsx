import type { BehaviorEvent, Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { BufferedText } from '../../ui/BufferedText';
import { Chips } from '../../ui/controls';
import { VariableField } from './VariableField';

/**
 * Detalls d'un esdeveniment: antecedent, conseqüència, modificadors, variables i comentari.
 * Tots són opcionals i es desen a mesura que es trien.
 */
export function EventFields({
  protocol,
  event,
  delay,
  onChange,
}: {
  protocol: Protocol;
  event: BehaviorEvent;
  /** Retard del desament del text mentre s'escriu. */
  delay?: number;
  onChange: (patch: (current: BehaviorEvent) => Partial<BehaviorEvent>) => void;
}) {
  const narrative = protocol.method.id === 'abcNarrative';
  const items = (list: { id: string; label: string }[]) =>
    list.map((x) => ({ value: x.id, label: x.label }));
  const comment = (
    <BufferedText
      multiline
      label={t(narrative ? 'event.narrative' : 'event.comment')}
      {...(narrative ? { hint: t('event.narrative.hint') } : {})}
      {...(delay === undefined ? {} : { delay })}
      value={event.comment}
      onCommit={(text) => {
        onChange(() => ({ comment: text }));
      }}
    />
  );
  return (
    <div className="event-fields">
      {narrative && comment}
      {narrative && protocol.codes.length > 0 && (
        <Chips
          single
          label={t('event.code')}
          value={event.codeId ? [event.codeId] : []}
          options={protocol.codes.map((c) => ({ value: c.id, label: c.name, color: c.color }))}
          onChange={([codeId = null]) => {
            onChange(() => ({ codeId }));
          }}
        />
      )}
      {protocol.antecedents.length > 0 && (
        <Chips
          single
          label={t('event.antecedent')}
          value={event.antecedentId ? [event.antecedentId] : []}
          options={items(protocol.antecedents)}
          onChange={([antecedentId = null]) => {
            onChange(() => ({ antecedentId }));
          }}
        />
      )}
      {protocol.consequences.length > 0 && (
        <Chips
          single
          label={t('event.consequence')}
          value={event.consequenceId ? [event.consequenceId] : []}
          options={items(protocol.consequences)}
          onChange={([consequenceId = null]) => {
            onChange(() => ({ consequenceId }));
          }}
        />
      )}
      {protocol.modifiers
        .filter(
          (m) =>
            m.values.length > 0 &&
            (m.codeIds.length === 0 || (event.codeId !== null && m.codeIds.includes(event.codeId))),
        )
        .map((m) => (
          <Chips
            key={m.id}
            single
            label={m.name}
            value={event.modifiers[m.id] ? [event.modifiers[m.id] ?? ''] : []}
            options={m.values.map((v) => ({ value: v, label: v }))}
            onChange={([value]) => {
              onChange((e) => {
                const { [m.id]: previous, ...others } = e.modifiers;
                void previous;
                return { modifiers: value === undefined ? others : { ...others, [m.id]: value } };
              });
            }}
          />
        ))}
      {protocol.variables
        .filter((v) => v.scope === 'event')
        .map((v) => (
          <VariableField
            key={v.id}
            variable={v}
            value={event.variables[v.id] ?? null}
            onChange={(value) => {
              onChange((e) => ({ variables: { ...e.variables, [v.id]: value } }));
            }}
          />
        ))}
      {!narrative && comment}
    </div>
  );
}
