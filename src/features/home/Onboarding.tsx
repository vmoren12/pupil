import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../data/context';
import { t } from '../../i18n';
import { usePreferences } from '../../state/preferences';
import { Button } from '../../ui/controls';
import { Icon, type IconName } from '../../ui/Icon';
import { loadExample } from '../settings/example';

const STEPS = ['what', 'where', 'start'] as const;
const POINTS = [
  ['lock', 'onboarding.where.device'],
  ['label', 'onboarding.where.codes'],
  ['download', 'onboarding.where.backup'],
] as const;

/** Benvinguda de tres pantalles. Es pot ometre en qualsevol moment i no torna a sortir. */
export function Onboarding({ sample }: { sample: ReactNode }) {
  const store = useStore();
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const [index, setIndex] = useState(0);
  const step = STEPS[index] ?? 'what';

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  useEffect(() => {
    heading.current?.focus();
  }, [index]);

  const finish = () => {
    usePreferences.setState({ welcomed: true });
  };
  const choices: { key: 'template' | 'blank' | 'example'; icon: IconName; run: () => void }[] = [
    { key: 'template', icon: 'library_books', run: () => void navigate('/protocols') },
    { key: 'blank', icon: 'add', run: () => void navigate('/protocols/nou') },
    { key: 'example', icon: 'monitoring', run: () => void loadExample(store) },
  ];
  return (
    <dialog
      ref={ref}
      className="onboarding"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <p className="onboarding-count">
        {t('onboarding.step', { n: index + 1, total: STEPS.length })}
      </p>
      <h2 id={id} ref={heading} tabIndex={-1}>
        {t(`onboarding.${step}`)}
      </h2>
      <p>{t(`onboarding.${step}.text`)}</p>
      {step === 'what' && sample}
      {step === 'where' && (
        <ul className="onboarding-points">
          {POINTS.map(([icon, key]) => (
            <li key={key}>
              <Icon name={icon} />
              <span>{t(key)}</span>
            </li>
          ))}
        </ul>
      )}
      {step === 'start' && (
        <ul className="onboarding-choices">
          {choices.map(({ key, icon, run }) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => {
                  finish();
                  run();
                }}
              >
                <Icon name={icon} />
                <span className="list-text">
                  <span className="list-title">{t(`onboarding.start.${key}`)}</span>
                  <span className="list-meta">{t(`onboarding.start.${key}.text`)}</span>
                </span>
                <Icon name="arrow_forward" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <Button variant="quiet" onClick={finish}>
          {t('onboarding.skip')}
        </Button>
        {index > 0 && (
          <Button
            onClick={() => {
              setIndex(index - 1);
            }}
          >
            {t('onboarding.back')}
          </Button>
        )}
        {index < STEPS.length - 1 && (
          <Button
            variant="primary"
            onClick={() => {
              setIndex(index + 1);
            }}
          >
            {t('onboarding.next')}
          </Button>
        )}
      </div>
    </dialog>
  );
}
