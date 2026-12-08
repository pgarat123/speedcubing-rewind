import Depot from './screens/Depot';
import Home from './screens/Home';
import Sessions from './screens/Sessions';
import Shared from './screens/Shared';
import { lazy, Suspense } from 'react';
import { AppProvider, useApp } from './state/app';

// La story (animations, export image) n'est chargée qu'au moment de l'ouvrir.
const Story = lazy(() => import('./screens/Story'));

function Screens() {
  const { screen } = useApp();
  if (screen === 'depot') return <Depot />;
  if (screen === 'sessions') return <Sessions />;
  if (screen === 'shared') return <Shared />;
  if (screen === 'story')
    return (
      <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
        <Story />
      </Suspense>
    );
  return <Home />;
}

export default function App() {
  return (
    <AppProvider>
      <Screens />
    </AppProvider>
  );
}
