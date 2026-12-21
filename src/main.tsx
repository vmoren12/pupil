import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/controls.css';
import './ui/styles/components.css';
import './ui/styles/charts.css';
import './ui/styles/shell.css';
import './ui/styles/report.css';
import './ui/styles/recorder.css';
// L'estil suau va a sobre de tot i només actua amb data-look="soft".
import './ui/styles/soft.css';
// Els colors principals i els seus fons, a sobre de tot, segons data-accent.
import './ui/styles/accents.css';
import { App } from './app/App';
import { listenForInstall } from './app/browser';
import { ErrorBoundary, ErrorScreen } from './app/ErrorScreen';
import { createDexieStore } from './data/dexieStore';
import { replayJournal } from './data/journal';
import { bindPreferences } from './state/preferences';
import { hasUnsaved, useUi } from './state/ui';

bindPreferences();
listenForInstall();

window.addEventListener('beforeunload', (e) => {
  if (hasUnsaved()) e.preventDefault();
});

// Una versió nova espera que la persona la demani: mai es recarrega l'app enmig de la feina.
const updateApp = registerSW({
  onNeedRefresh: () => {
    useUi.setState({ applyUpdate: () => void updateApp(true) });
  },
});

const container = document.getElementById('root');
if (!container) throw new Error('Falta #root');
const root = createRoot(container);
const store = createDexieStore();

async function start(): Promise<void> {
  // Si la recuperació falla, el diari es conserva i es torna a provar el proper cop.
  await replayJournal(store).catch(console.error);
  // Que falli la neteja de la paperera no ha d'impedir treballar.
  store.trash.purgeExpired().catch(console.error);
}

try {
  await store.open();
  if (!store.lock.isLocked()) await start();
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <App store={store} start={start} />
      </ErrorBoundary>
    </StrictMode>,
  );
} catch (error) {
  root.render(<ErrorScreen error={error} />);
}
