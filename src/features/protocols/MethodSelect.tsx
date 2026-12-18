import { METHOD_GROUPS } from '../../domain/methods';
import type { MethodId } from '../../domain/types';
import { t } from '../../i18n';
import { WhatMeans } from '../../ui/controls';
import { METHOD_ICONS } from '../../ui/names';
import { Select } from '../../ui/Select';

export function MethodHelp({ method }: { method: MethodId }) {
  return (
    <WhatMeans>
      <p>{t(`method.${method}.what`)}</p>
      <dl>
        <dt>{t('method.help.when')}</dt>
        <dd>{t(`method.${method}.when`)}</dd>
        <dt>{t('method.help.read')}</dt>
        <dd>{t(`method.${method}.read`)}</dd>
      </dl>
    </WhatMeans>
  );
}

export function MethodSelect({
  value,
  hideLabel = false,
  onChange,
}: {
  value: MethodId;
  hideLabel?: boolean;
  onChange: (method: MethodId) => void;
}) {
  return (
    <div className="method-select">
      <Select
        hideLabel={hideLabel}
        label={t('protocol.method')}
        value={value}
        onChange={onChange}
        options={METHOD_GROUPS.flatMap((g) =>
          g.methods.map((m) => ({
            value: m,
            label: t(`method.${m}`),
            description: t(`method.${m}.what`),
            icon: METHOD_ICONS[m],
            group: t(`method.group.${g.id}`),
          })),
        )}
      />
      <MethodHelp method={value} />
    </div>
  );
}
