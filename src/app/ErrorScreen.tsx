import { Component, type ReactNode } from 'react';
import { useRouteError } from 'react-router-dom';
import { DataError } from '../data/store';
import { t } from '../i18n';
import { Button } from '../ui/controls';

export function ErrorScreen({ error }: { error: unknown }) {
  return (
    <main className="error-screen" role="alert">
      <h1>{t('error.title')}</h1>
      <p>{t(`error.${error instanceof DataError ? error.kind : 'unknown'}`)}</p>
      <Button
        variant="primary"
        onClick={() => {
          window.location.reload();
        }}
      >
        {t('error.reload')}
      </Button>
    </main>
  );
}

export function RouteError() {
  return <ErrorScreen error={useRouteError()} />;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  override state: { error: unknown } = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override render() {
    return this.state.error ? <ErrorScreen error={this.state.error} /> : this.props.children;
  }
}
