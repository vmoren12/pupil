import { useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { DataContext } from '../data/context';
import type { DataStore } from '../data/store';
import { useAutoLock } from '../state/lock';
import { LockScreen } from './LockScreen';
import { router } from './router';

function Opened({ store }: { store: DataStore }) {
  useAutoLock(store);
  return (
    <DataContext.Provider value={store}>
      <RouterProvider router={router} />
    </DataContext.Provider>
  );
}

/** `start` recupera els canvis pendents i neteja la paperera: cal tenir les dades obertes. */
export function App({ store, start }: { store: DataStore; start: () => Promise<void> }) {
  const [locked, setLocked] = useState(store.lock.isLocked);
  if (!locked) return <Opened store={store} />;
  return (
    <LockScreen
      store={store}
      onOpen={() => {
        void start().then(() => {
          setLocked(false);
        });
      }}
    />
  );
}
