import type { Method, MethodParams } from '../../domain/types';
import { formatNumber, t } from '../../i18n';
import { NumberField, Segmented, Switch } from '../../ui/controls';
import { LinesField } from './LinesField';

const DEFAULT_MINUTES = 20;
type Order = 'fixed' | 'random';

function Minutes({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (minutes: number | null) => void;
}) {
  return (
    <div className="row">
      <Switch
        icon="timer"
        label={t('params.planned')}
        checked={value !== null}
        onChange={(on) => {
          onChange(on ? DEFAULT_MINUTES : null);
        }}
      />
      {value !== null && (
        <NumberField
          label={t('params.minutes')}
          unit={t('unit.min')}
          min={1}
          max={480}
          value={value}
          onChange={onChange}
        />
      )}
    </div>
  );
}

function Seconds({
  label,
  value,
  min,
  step = 5,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <NumberField
      label={label}
      unit={t('unit.s')}
      min={min}
      max={3600}
      step={step}
      value={value}
      onChange={onChange}
    />
  );
}

function OrderField({ value, onChange }: { value: Order; onChange: (value: Order) => void }) {
  return (
    <Segmented
      label={t('params.order')}
      value={value}
      onChange={onChange}
      options={[
        { value: 'fixed', label: t('params.order.fixed'), icon: 'arrow_downward' },
        { value: 'random', label: t('params.order.random'), icon: 'swap_horiz' },
      ]}
    />
  );
}

/** Paràmetres propis del mètode triat. */
export function MethodParamsFields({
  method,
  onChange,
}: {
  method: Method;
  onChange: (method: Method) => void;
}) {
  switch (method.id) {
    case 'event':
    case 'mixed':
      return (
        <Minutes
          value={method.params.sessionMinutes}
          onChange={(sessionMinutes) => {
            onChange({ ...method, params: { sessionMinutes } });
          }}
        />
      );
    case 'duration': {
      const set = (patch: Partial<MethodParams['duration']>) => {
        onChange({ ...method, params: { ...method.params, ...patch } });
      };
      return (
        <>
          <Minutes
            value={method.params.sessionMinutes}
            onChange={(sessionMinutes) => {
              set({ sessionMinutes });
            }}
          />
          <div className="row">
            <Seconds
              label={t('params.merge')}
              min={0}
              step={1}
              value={Math.round(method.params.mergeGapMs / 1000)}
              onChange={(s) => {
                set({ mergeGapMs: s * 1000 });
              }}
            />
            <Seconds
              label={t('params.minEpisode')}
              min={0}
              step={1}
              value={Math.round(method.params.minEpisodeMs / 1000)}
              onChange={(s) => {
                set({ minEpisodeMs: s * 1000 });
              }}
            />
          </div>
        </>
      );
    }
    case 'partialInterval':
    case 'wholeInterval':
    case 'momentary': {
      const { intervalSeconds, recordSeconds, intervalCount } = method.params;
      const set = (patch: Partial<MethodParams['momentary']>) => {
        onChange({ ...method, params: { ...method.params, ...patch } });
      };
      return (
        <>
          <div className="row">
            <Seconds
              label={t('params.interval')}
              min={5}
              value={intervalSeconds}
              onChange={(v) => {
                set({ intervalSeconds: v });
              }}
            />
            <Seconds
              label={t('params.record')}
              min={0}
              value={recordSeconds}
              onChange={(v) => {
                set({ recordSeconds: v });
              }}
            />
            <NumberField
              label={t('params.count')}
              min={1}
              max={999}
              step={5}
              value={intervalCount}
              onChange={(v) => {
                set({ intervalCount: v });
              }}
            />
          </div>
          <p className="muted">
            {t('params.total', {
              n: formatNumber(((intervalSeconds + recordSeconds) * intervalCount) / 60),
            })}
          </p>
        </>
      );
    }
    case 'plaCheck': {
      const set = (patch: Partial<MethodParams['plaCheck']>) => {
        onChange({ ...method, params: { ...method.params, ...patch } });
      };
      return (
        <div className="row">
          <Seconds
            label={t('params.every')}
            min={10}
            value={method.params.intervalSeconds}
            onChange={(v) => {
              set({ intervalSeconds: v });
            }}
          />
          <NumberField
            label={t('params.present')}
            min={1}
            max={60}
            value={method.params.studentsPresent}
            onChange={(v) => {
              set({ studentsPresent: v });
            }}
          />
        </div>
      );
    }
    case 'scan': {
      const set = (patch: Partial<MethodParams['scan']>) => {
        onChange({ ...method, params: { ...method.params, ...patch } });
      };
      return (
        <div className="row">
          <Seconds
            label={t('params.every')}
            min={10}
            value={method.params.intervalSeconds}
            onChange={(v) => {
              set({ intervalSeconds: v });
            }}
          />
          <OrderField
            value={method.params.order}
            onChange={(order) => {
              set({ order });
            }}
          />
        </div>
      );
    }
    case 'focalRotation': {
      const set = (patch: Partial<MethodParams['focalRotation']>) => {
        onChange({ ...method, params: { ...method.params, ...patch } });
      };
      return (
        <div className="row">
          <NumberField
            label={t('params.turn')}
            unit={t('unit.min')}
            min={1}
            max={60}
            value={method.params.turnMinutes}
            onChange={(v) => {
              set({ turnMinutes: v });
            }}
          />
          <OrderField
            value={method.params.order}
            onChange={(order) => {
              set({ order });
            }}
          />
        </div>
      );
    }
    case 'comparison': {
      const set = (patch: Partial<MethodParams['comparison']>) => {
        onChange({ ...method, params: { ...method.params, ...patch } });
      };
      return (
        <div className="row">
          <Seconds
            label={t('params.interval')}
            min={5}
            value={method.params.intervalSeconds}
            onChange={(v) => {
              set({ intervalSeconds: v });
            }}
          />
          <NumberField
            label={t('params.everyN')}
            min={2}
            max={20}
            value={method.params.everyNIntervals}
            onChange={(v) => {
              set({ everyNIntervals: v });
            }}
          />
        </div>
      );
    }
    case 'rating': {
      const { slots, anchors } = method.params;
      return (
        <div className="row">
          <LinesField
            label={t('params.slots')}
            hint={t('params.slots.hint')}
            value={slots}
            onChange={(next) => {
              if (next.length > 0)
                onChange({ ...method, params: { ...method.params, slots: next } });
            }}
          />
          <LinesField
            label={t('params.anchors')}
            hint={t('params.anchors.hint')}
            value={anchors}
            onChange={(next) => {
              if (next.length === 5)
                onChange({ ...method, params: { ...method.params, anchors: next } });
            }}
          />
        </div>
      );
    }
    default:
      return <p className="muted">{t('params.none')}</p>;
  }
}
