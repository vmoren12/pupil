import { isTemplate } from '../../domain/templates';
import type { Id, Protocol } from '../../domain/types';
import { t } from '../../i18n';
import { METHOD_ICONS } from '../../ui/names';
import { Select, type Option } from '../../ui/Select';

const NONE = '';

/** Tria entre els protocols propis i les plantilles. */
export function ProtocolSelect({
  protocols,
  value,
  onChange,
  optional = true,
}: {
  protocols: Protocol[];
  value: Id | null;
  onChange: (id: Id | null) => void;
  /** Permet deixar-ho sense protocol. */
  optional?: boolean;
}) {
  const missing = value !== null && !protocols.some((p) => p.id === value);
  const options: Option<string>[] = protocols.map((p) => ({
    value: p.id,
    label: p.name || t('protocol.untitled'),
    description: t(`method.${p.method.id}`),
    icon: METHOD_ICONS[p.method.id],
    group: t(isTemplate(p.id) ? 'protocols.templates' : 'protocols.own'),
  }));
  if (missing) options.unshift({ value, label: t('case.protocol.trashed'), icon: 'delete' });
  if (optional) options.unshift({ value: NONE, label: t('cases.noProtocol'), icon: 'block' });
  return (
    <Select
      label={t('case.protocol')}
      placeholder={t('prepare.protocol.choose')}
      value={value ?? (optional ? NONE : null)}
      options={options}
      onChange={(id) => {
        onChange(id || null);
      }}
    />
  );
}
