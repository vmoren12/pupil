import { create } from 'zustand';

/** Esdeveniment de Chromium que permet oferir la instal·lació; encara no és als tipus del DOM. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

export const useInstall = create<{ event: InstallPromptEvent | null }>()(() => ({ event: null }));

export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ event: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => {
    useInstall.setState({ event: null });
  });
}

export const isInstalled = () => matchMedia('(display-mode: standalone)').matches;

/** `storage` no existeix fora de contextos segurs. */
const storage = (): StorageManager | undefined =>
  (navigator as { storage?: StorageManager }).storage;

/** Demana al navegador que no esborri les dades quan falti espai. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await storage()?.persist()) ?? false;
  } catch {
    return false;
  }
}

export async function storageStatus(): Promise<{ persisted: boolean; usedMb: number } | null> {
  const manager = storage();
  if (!manager) return null;
  const [persisted, { usage = 0 }] = await Promise.all([manager.persisted(), manager.estimate()]);
  return { persisted, usedMb: usage / 1e6 };
}
