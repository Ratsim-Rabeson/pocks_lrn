import { useRegisterSW } from 'virtual:pwa-register/react';
import { href, useRoute } from './router';
import { useSettings } from './settings';
import { Home } from './screens/Home';
import { DrillSession } from './screens/DrillSession';
import { StatsScreen } from './screens/StatsScreen';
import { LessonsScreen } from './screens/LessonsScreen';
import { PlaySetup } from './screens/PlaySetup';
import { PlayTable } from './screens/PlayTable';
import { SettingsScreen } from './screens/SettingsScreen';
import { VocabScreen } from './screens/VocabScreen';

export function App() {
  const route = useRoute();
  const [settings, updateSettings] = useSettings();
  useRegisterSW({ immediate: true });

  let screen: React.ReactNode;
  switch (route[0]) {
    case 'drill':
      screen = <DrillSession key={route.join('/')} drillId={route[1]} settings={settings} />;
      break;
    case 'review':
      screen = <DrillSession key="review" review settings={settings} />;
      break;
    case 'stats':
      screen = <StatsScreen />;
      break;
    case 'lessons':
      screen = <LessonsScreen />;
      break;
    case 'play':
      screen = route[1] === 'table' ? <PlayTable settings={settings} /> : <PlaySetup />;
      break;
    case 'vocab':
      screen = <VocabScreen focus={route[1]} />;
      break;
    case 'settings':
      screen = <SettingsScreen settings={settings} update={updateSettings} />;
      break;
    default:
      screen = <Home settings={settings} update={updateSettings} />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <a href={href()} className="brand">
          POCKs<span>_LRN</span>
        </a>
        <nav>
          <a href={href()}>Exercices</a>
          <a href={href('play')}>Jouer</a>
          <a href={href('stats')}>Stats</a>
          <a href={href('lessons')}>Fiches</a>
          <a href={href('vocab')}>Lexique</a>
          <a href={href('settings')} aria-label="Réglages">⚙</a>
        </nav>
      </header>
      <main>{screen}</main>
    </div>
  );
}
