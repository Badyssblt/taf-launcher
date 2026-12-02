import { useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { Toast } from './components/Toast';
import { UpdateGate } from './components/UpdateGate';
import { onGameExited, onInstallProgress } from './lib/native';
import { AdminConsole } from './pages/AdminConsole';
import { ChangePassword, Login } from './pages/Auth';
import { Builds, Downloads } from './pages/BuildsAndDownloads';
import { GameForm } from './pages/GameForm';
import { GamePage } from './pages/GamePage';
import { Library } from './pages/Library';
import { Settings } from './pages/Settings';
import { useStore } from './store';

export default function App() {
  const phase = useStore((s) => s.phase);
  const page = useStore((s) => s.page);
  const isAdmin = useStore((s) => s.account?.role === 'admin');

  useEffect(() => {
    // Un seul abonnement aux evenements du coeur Rust pour toute la vie de l'application.
    const unlisten = Promise.all([
      onInstallProgress((p) => useStore.getState().setProgress(p)),
      onGameExited((slug) => useStore.getState().setRunning(slug, false)),
    ]);
    return () => void unlisten.then((fns) => fns.forEach((f) => f()));
  }, []);

  // Demarrage de session, puis actualisation periodique du catalogue (nouvelles versions, actualites).
  useEffect(() => {
    void useStore.getState().boot();
    const t = setInterval(() => {
      if (useStore.getState().phase === 'ready') void useStore.getState().refreshCatalog();
    }, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  // Les pages d'administration sont reservees aux admins, meme si on y arrive par un lien.
  const adminPage = page.startsWith('admin');
  const route = adminPage && !isAdmin ? 'library' : page;

  let body: React.ReactNode;
  if (route.startsWith('game/')) body = <GamePage slug={route.slice(5)} />;
  else if (route === 'admin') body = <AdminConsole />;
  else if (route === 'admin/new') body = <GameForm />;
  else if (route.startsWith('admin/edit/')) body = <GameForm key={route} id={route.slice('admin/edit/'.length)} />;
  else body = null;

  const withSidebar = body === null;

  return (
    <UpdateGate>
      <div className="flex h-full flex-col bg-bg">
        <TitleBar />
        {phase === 'boot' && <div className="grid flex-1 place-items-center text-[13px] text-fg-3">Chargement</div>}
        {phase === 'login' && <Login />}
        {phase === 'password' && <ChangePassword />}
        {phase === 'ready' &&
          (withSidebar ? (
            <div className="flex min-h-0 flex-1">
              <Sidebar />
              <main className="flex min-w-0 flex-1 flex-col bg-bg">
                {route === 'builds' ? <Builds /> : route === 'downloads' ? <Downloads /> : route === 'settings' ? <Settings /> : <Library />}
              </main>
            </div>
          ) : (
            <main className="flex min-h-0 flex-1 flex-col bg-bg">{body}</main>
          ))}
        <Toast />
      </div>
    </UpdateGate>
  );
}
