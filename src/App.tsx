import Depot from './screens/Depot';
import Home from './screens/Home';
import Sessions from './screens/Sessions';
import Shared from './screens/Shared';
import { lazy, Suspense, useEffect } from 'react';
import { AppProvider, useApp } from './state/app';

// La story (animations, export image) n'est chargée qu'au moment de l'ouvrir.
const Story = lazy(() => import('./screens/Story'));

/** Couleur du navigateur (barre de Safari, Chrome) : noire dans la story, encre ailleurs. */
function useBrowserTint(screen: string) {
  useEffect(() => {
    const color = screen === 'story' ? '#000000' : '#0F0F12';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
  }, [screen]);
}

function Screens() {
  const { screen } = useApp();
  useBrowserTint(screen);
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
