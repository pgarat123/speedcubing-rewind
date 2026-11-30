import Depot from './screens/Depot';
import Home from './screens/Home';
import Sessions from './screens/Sessions';
import Story from './screens/Story';
import { AppProvider, useApp } from './state/app';

function Screens() {
  const { screen } = useApp();
  if (screen === 'depot') return <Depot />;
  if (screen === 'sessions') return <Sessions />;
  if (screen === 'story') return <Story />;
  return <Home />;
}

export default function App() {
  return (
    <AppProvider>
      <Screens />
    </AppProvider>
  );
}
