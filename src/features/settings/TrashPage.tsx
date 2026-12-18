import { useState } from 'react';
import { useStore, useTrash } from '../../data/context';
import type { TrashItem } from '../../data/store';
import { formatDate, t } from '../../i18n';
import { showToast, trackSave } from '../../state/ui';
import { Button, IconButton } from '../../ui/controls';
import { ConfirmDialog, EmptyState, Loading, Page } from '../../ui/layout';

export function TrashPage() {
  const store = useStore();
  const items = useTrash();
  const [purging, setPurging] = useState<TrashItem | null>(null);
  const label = (item: TrashItem) => item.name || t('trash.unnamed');

  const restore = async (item: TrashItem) => {
    if (await trackSave(`${item.id}-trash`, () => store.trash.restore(item)))
      showToast(t('trash.restored', { name: label(item) }));
  };
  const purge = (item: TrashItem) => {
    setPurging(null);
    void trackSave(`${item.id}-trash`, () => store.trash.purge(item));
  };

  return (
    <Page title={t('trash.title')} back={{ to: '/configuracio', page: t('settings.title') }}>
      {!items ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon="delete" title={t('trash.empty')} text={t('trash.text')} />
      ) : (
        <>
          <p className="muted">{t('trash.text')}</p>
          <ul className="list panel-list">
            {items.map((item) => (
              <li key={item.id} className="list-row">
                <span className="list-text">
                  <span className="list-title">{label(item)}</span>
                  <span className="list-meta">
                    {t('trash.deletedOn', {
                      kind: t(`trash.kind.${item.kind}`),
                      date: formatDate(item.deletedAt),
                    })}
                  </span>
                </span>
                <span className="actions">
                  <Button
                    icon="restore_from_trash"
                    aria-label={t('trash.restoreItem', { name: label(item) })}
                    onClick={() => void restore(item)}
                  >
                    {t('trash.restore')}
                  </Button>
                  <IconButton
                    icon="delete"
                    label={t('trash.purgeItem', { name: label(item) })}
                    onClick={() => {
                      setPurging(item);
                    }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {purging && (
        <ConfirmDialog
          title={t('trash.purge.title', { name: label(purging) })}
          confirm={t('trash.purge')}
          onConfirm={() => {
            purge(purging);
          }}
          onClose={() => {
            setPurging(null);
          }}
        >
          <p>{t(purging.kind === 'case' ? 'trash.purge.case' : 'trash.purge.text')}</p>
        </ConfirmDialog>
      )}
    </Page>
  );
}
