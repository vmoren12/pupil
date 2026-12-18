import type { Issue } from '../../domain/protocol';
import type { Id } from '../../domain/types';
import { t } from '../../i18n';
import { Icon } from '../../ui/Icon';

function IssueGroup({
  level,
  issues,
  onSelect,
}: {
  level: Issue['level'];
  issues: Issue[];
  onSelect: (codeId: Id) => void;
}) {
  const own = issues.filter((i) => i.level === level);
  if (own.length === 0) return null;
  return (
    <div className={`issues issues-${level}`}>
      <h3>
        <Icon name={level} />
        {t(level === 'error' ? 'issues.errors' : 'issues.warnings')}
      </h3>
      <ul>
        {own.map((issue) => {
          const { type, codeId, value = '' } = issue;
          const text = t(`issue.${type}`, { value });
          return (
            <li key={`${type}-${codeId ?? ''}`}>
              {codeId ? (
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    onSelect(codeId);
                  }}
                >
                  {text}
                </button>
              ) : (
                text
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function IssuesPanel({
  issues,
  onSelect,
}: {
  issues: Issue[];
  onSelect: (codeId: Id) => void;
}) {
  return (
    <aside className="review" aria-labelledby="revisio">
      <h2 id="revisio">{t('issues.title')}</h2>
      {issues.length === 0 && (
        <p className="review-ready">
          <Icon name="check_circle" />
          {t('issues.ready')}
        </p>
      )}
      <IssueGroup level="error" issues={issues} onSelect={onSelect} />
      <IssueGroup level="warning" issues={issues} onSelect={onSelect} />
    </aside>
  );
}
