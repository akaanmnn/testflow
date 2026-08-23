/** Uygulama iskeleti: oturum kapısı + kenar çubuğu navigasyonu + ekranlar. */
import { useEffect, useState } from 'react';
import { initApiBase } from './api';
import { AuthProvider, AuthScreen, useAuth } from './auth';
import { bridge } from './bridge';
import { ServerSetupScreen } from './server-setup';
import { EnvironmentsScreen } from './screens/environments';
import { RecorderFlow } from './screens/recorder';
import { RunDetailScreen, RunsScreen } from './screens/runs';
import { ScenarioEditScreen, ScenariosScreen } from './screens/scenarios';
import { TeamScreen } from './screens/team';
import { TestDataScreen } from './screens/testdata';

type Route =
  | { name: 'scenarios' }
  | { name: 'scenario-edit'; id: string }
  | { name: 'record' }
  | { name: 'test-data' }
  | { name: 'environments' }
  | { name: 'runs' }
  | { name: 'run-detail'; id: string }
  | { name: 'team' };

const NAV: { route: Route['name']; label: string }[] = [
  { route: 'scenarios', label: 'Senaryolar' },
  { route: 'test-data', label: 'Test Verileri' },
  { route: 'environments', label: 'Ortamlar' },
  { route: 'runs', label: 'Koşumlar' },
  { route: 'team', label: 'Ekip' },
];

export function App() {
  // Madde 1: sunucu adresi çalışma zamanında çözülür
  const [boot, setBoot] = useState<'loading' | 'setup' | 'ready'>('loading');

  useEffect(() => {
    void (async () => {
      let configUrl: string | null = null;
      try {
        configUrl = (await bridge().getConfig()).apiUrl;
      } catch {
        /* köprü yoksa (salt tarayıcı geliştirme) build-time/dev varsayılanına düş */
      }
      setBoot(initApiBase(configUrl) ? 'ready' : 'setup');
    })();
  }, []);

  if (boot === 'loading') return null;
  if (boot === 'setup') return <ServerSetupScreen onDone={() => setBoot('ready')} />;
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}

function Gate() {
  const { me, loading } = useAuth();
  if (loading) return null;
  if (!me) return <AuthScreen />;
  return <Shell />;
}

function Shell() {
  const { me, logout } = useAuth();
  const [route, setRoute] = useState<Route>({ name: 'scenarios' });
  const active =
    route.name === 'scenario-edit' || route.name === 'record'
      ? 'scenarios'
      : route.name === 'run-detail'
        ? 'runs'
        : route.name;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          TestFlow
          <small>Kodsuz test otomasyonu</small>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <button
              key={n.route}
              className={active === n.route ? 'active' : ''}
              onClick={() => setRoute({ name: n.route } as Route)}
            >
              {n.label}
            </button>
          ))}
        </nav>
        <div className="foot">
          <div className="who">{me?.email}</div>
          <div>{me?.role === 'admin' ? 'Yönetici' : 'Üye'}</div>
          <button onClick={logout}>Çıkış yap</button>
        </div>
      </aside>
      <main className="content">
        <div className="page">
          {route.name === 'scenarios' && (
            <ScenariosScreen
              onOpen={(id) => setRoute({ name: 'scenario-edit', id })}
              onNewScenario={() => setRoute({ name: 'record' })}
            />
          )}
          {route.name === 'scenario-edit' && (
            <ScenarioEditScreen
              id={route.id}
              onBack={() => setRoute({ name: 'scenarios' })}
              onRunFinished={(runId) => setRoute({ name: 'run-detail', id: runId })}
            />
          )}
          {route.name === 'record' && (
            <RecorderFlow
              onDone={() => setRoute({ name: 'scenarios' })}
              onCancel={() => setRoute({ name: 'scenarios' })}
            />
          )}
          {route.name === 'test-data' && <TestDataScreen />}
          {route.name === 'environments' && <EnvironmentsScreen />}
          {route.name === 'runs' && <RunsScreen />}
          {route.name === 'run-detail' && (
            <RunDetailScreen id={route.id} onBack={() => setRoute({ name: 'runs' })} />
          )}
          {route.name === 'team' && <TeamScreen />}
        </div>
      </main>
    </div>
  );
}
