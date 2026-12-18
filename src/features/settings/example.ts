import type { DataStore } from '../../data/store';
import { EXAMPLE_CASES, exampleData } from '../../domain/example';
import { t } from '../../i18n';
import { now } from '../../state/clock';
import { showToast, trackSave } from '../../state/ui';

async function purgeExample(store: DataStore): Promise<void> {
  for (const id of EXAMPLE_CASES) await store.trash.purge({ kind: 'case', id });
}

export async function loadExample(store: DataStore): Promise<boolean> {
  const ok = await trackSave('exemple', async () => {
    await purgeExample(store);
    await store.backup.write({ ...exampleData(now()) }, 'merge');
  });
  if (ok) showToast(t('example.loaded'));
  return ok;
}

export async function removeExample(store: DataStore): Promise<void> {
  if (await trackSave('exemple', () => purgeExample(store))) showToast(t('example.removed'));
}
