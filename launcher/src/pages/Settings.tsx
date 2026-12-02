import { getVersion } from '@tauri-apps/api/app';
import { open } from '@tauri-apps/plugin-dialog';
import { check } from '@tauri-apps/plugin-updater';
import { FolderOpen, LogOut } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Panel, Segmented } from '../components/ui';
import { inTauri } from '../lib/native';
import { useStore } from '../store';

function Row({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="row-line flex items-center justify-between gap-8 py-4">
      <div className="min-w-0">
        <div className="font-medium">{title}</div>
        {hint && <div className="mt-0.5 truncate text-[13px] text-fg-3">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

const ROLE: Record<string, string> = { admin: 'Administrateur', tester: 'Testeur', user: 'Ami' };

export function Settings() {
  const { account, libraryDir, setLibraryDir, logout, notify, progress, theme, setTheme } = useStore();
  const [version, setVersion] = useState('dev');
  const [checking, setChecking] = useState(false);
  const installing = Object.keys(progress).length > 0;

  useEffect(() => {
    if (inTauri) getVersion().then(setVersion).catch(() => {});
  }, []);

  async function pickDir() {
    const dir = await open({ directory: true, multiple: false, defaultPath: libraryDir || undefined, title: 'Dossier des jeux' });
    if (typeof dir === 'string') {
      await setLibraryDir(dir);
      notify('Dossier modifié. Les jeux déjà installés restent où ils sont.');
    }
  }

  async function checkUpdate() {
    setChecking(true);
    try {
      const update = await check();
      notify(update ? `Version ${update.version} disponible, elle s’installera au prochain démarrage.` : 'Mirador est à jour');
    } catch {
      notify('Impossible de vérifier les mises à jour', 'error');
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <header className="border-b border-line px-8 py-5">
        <h1 className="text-2xl font-semibold">Paramètres</h1>
      </header>
      <div className="max-w-[760px] px-8 py-6">
        <Panel className="px-6 py-2">
          <Row title="Thème" hint="Sombre ou clair, mémorisé sur cet appareil.">
            <Segmented label="Thème" value={theme} onChange={setTheme} options={[{ value: 'dark', label: 'Sombre' }, { value: 'light', label: 'Clair' }]} className="w-48" />
          </Row>
          <Row title="Dossier des jeux" hint={<span className="mono text-xs">{libraryDir || '—'}</span>}>
            <Button onClick={pickDir} disabled={!inTauri || installing}>
              <FolderOpen size={16} strokeWidth={1.75} /> Changer
            </Button>
          </Row>
          <Row title={account?.pseudo ?? 'Compte'} hint={`${account?.email ?? ''} · ${ROLE[account?.role ?? 'user']}`}>
            <Button onClick={logout}>
              <LogOut size={16} strokeWidth={1.75} /> Se déconnecter
            </Button>
          </Row>
          <Row title="Mirador" hint={<span className="mono text-xs">Version {version}</span>}>
            <Button onClick={checkUpdate} loading={checking} disabled={!inTauri}>
              Rechercher une mise à jour
            </Button>
          </Row>
        </Panel>
      </div>
    </div>
  );
}
