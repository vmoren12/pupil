import { lazy } from 'react';
import { createHashRouter } from 'react-router-dom';
import { CasePage } from '../features/cases/CasePage';
import { CasesPage } from '../features/cases/CasesPage';
import { NewCasePage } from '../features/cases/NewCasePage';
import { HomePage } from '../features/home/HomePage';
import { NewProtocolPage } from '../features/protocols/NewProtocolPage';
import { ProtocolPage } from '../features/protocols/ProtocolPage';
import { ProtocolsPage } from '../features/protocols/ProtocolsPage';
import { PreparePage } from '../features/record/PreparePage';
import { RecordPage, TrialPage } from '../features/record/RecordPage';
import { SessionPage } from '../features/session/SessionPage';
import { SessionsPage } from '../features/sessions/SessionsPage';
import { PrivacyPage } from '../features/settings/PrivacyPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { TrashPage } from '../features/settings/TrashPage';
import { NotFound } from '../ui/layout';
import { RouteError } from './ErrorScreen';
import { Shell } from './Shell';

/** El que no cal per començar a observar es carrega quan s'obre. Sense connexió també hi és. */
const AnalysisPage = lazy(async () => ({
  default: (await import('../features/analysis/AnalysisPage')).AnalysisPage,
}));
const ReportPage = lazy(async () => ({
  default: (await import('../features/report/ReportPage')).ReportPage,
}));
const ImportProtocolPage = lazy(async () => ({
  default: (await import('../features/files/ImportProtocolPage')).ImportProtocolPage,
}));
const ImportSessionsPage = lazy(async () => ({
  default: (await import('../features/files/ImportSessionsPage')).ImportSessionsPage,
}));
const HelpPage = lazy(async () => ({
  default: (await import('../features/help/HelpPage')).HelpPage,
}));

/** Rutes amb #: l'app es pot servir des de qualsevol carpeta estàtica sense configurar res. */
export const router = createHashRouter([
  // El registre ocupa tota la pantalla, sense navegació.
  { path: 'registre/:id', element: <RecordPage />, errorElement: <RouteError /> },
  { path: 'provar/:id', element: <TrialPage />, errorElement: <RouteError /> },
  {
    element: <Shell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'observar', element: <PreparePage /> },
      { path: 'sessions', element: <SessionsPage /> },
      { path: 'sessions/importar', element: <ImportSessionsPage /> },
      { path: 'sessions/:id', element: <SessionPage /> },
      { path: 'analisi', element: <AnalysisPage /> },
      { path: 'casos', element: <CasesPage /> },
      { path: 'casos/nou', element: <NewCasePage /> },
      { path: 'casos/:id', element: <CasePage /> },
      { path: 'casos/:id/informe', element: <ReportPage /> },
      { path: 'protocols', element: <ProtocolsPage /> },
      { path: 'protocols/importar', element: <ImportProtocolPage /> },
      { path: 'protocols/nou', element: <NewProtocolPage /> },
      { path: 'protocols/:id', element: <ProtocolPage /> },
      { path: 'ajuda', element: <HelpPage key="guide" doc="guide" /> },
      { path: 'ajuda/metode', element: <HelpPage key="method" doc="method" /> },
      { path: 'configuracio', element: <SettingsPage /> },
      { path: 'configuracio/paperera', element: <TrashPage /> },
      { path: 'configuracio/privadesa', element: <PrivacyPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
