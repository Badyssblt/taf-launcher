import { Download, LayoutGrid, Moon, Package, Settings, Shield, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatBytes } from '../lib/format';
import { useStore } from '../store';
import { Avatar, ProgressBar } from './ui';
import { Wordmark } from './Logo';

const ICON = { size: 18, strokeWidth: 1.75 } as const;

function NavItem({ icon, label, active, onClick, right }: { icon: ReactNode; label: string; active: boolean; onClick: () => void; right?: ReactNode }) {
  return (
    <button type="button" className="nav-item" aria-current={active ? 'page' : undefined} onClick={onClick}>
      {icon}
      <span className="flex-1">{label}</span>
      {right}
    </button>
  );
}

export function Sidebar() {
  const { page, go, games, account, progress, theme, setTheme } = useStore();
  const downloads = Object.values(progress);
  const isAdmin = account?.role === 'admin';
  const roleLabel = account?.role === 'admin' ? 'En ligne · admin' : account?.role === 'tester' ? 'En ligne · testeur' : 'En ligne';
  const inLibrary = page === 'library' || page.startsWith('game/');

  return (
    <nav aria-label="Navigation principale" className="flex w-[248px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface px-3 pb-4 pt-5">
      <Wordmark />

      <div className="flex flex-col gap-0.5">
        <NavItem
          icon={<LayoutGrid {...ICON} />}
          label="Bibliothèque"
          active={inLibrary}
          onClick={() => go('library')}
          right={<span className="mono text-[11px] text-fg-3">{games.length}</span>}
        />
        <NavItem icon={<Package {...ICON} />} label="Builds" active={page === 'builds'} onClick={() => go('builds')} />
        <NavItem
          icon={<Download {...ICON} />}
          label="Téléchargements"
          active={page === 'downloads'}
          onClick={() => go('downloads')}
          right={downloads.length > 0 ? <span className="count accent">{downloads.length}</span> : undefined}
        />
        {isAdmin && <NavItem icon={<Shield {...ICON} />} label="Administration" active={page.startsWith('admin')} onClick={() => go('admin')} />}
      </div>

      <div className="mt-auto flex flex-col gap-4">
        {downloads.slice(0, 1).map((p) => {
          const game = games.find((g) => g.slug === p.slug);
          const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
          return (
            <button key={p.slug} type="button" onClick={() => go('downloads')} className="flex flex-col gap-2 rounded-[10px] border border-line p-3 text-left">
              <span className="flex justify-between gap-2 text-[13px]">
                <span className="font-medium">{game?.name ?? p.slug}</span>
                <span className="mono text-fg-2">{p.total ? `${pct} %` : '…'}</span>
              </span>
              <div role="progressbar" aria-label={`Téléchargement de ${game?.name ?? p.slug}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                <ProgressBar value={p.total ? p.done / p.total : 0} indeterminate={p.total === 0} />
              </div>
              <span className="text-xs text-fg-3">{p.total ? `${formatBytes(p.done)} sur ${formatBytes(p.total)}` : 'Préparation'}</span>
            </button>
          );
        })}

        <div role="group" aria-label="Thème" className="seg" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          {([['dark', 'Sombre', <Moon key="m" size={16} strokeWidth={1.75} />], ['light', 'Clair', <Sun key="s" size={16} strokeWidth={1.75} />]] as const).map(([value, label, icon]) => (
            <button key={value} type="button" aria-pressed={theme === value} onClick={() => setTheme(value)} className="flex h-9 items-center justify-center gap-2 text-[13px] font-medium">
              {icon}
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 px-1">
          <Avatar name={account?.pseudo ?? '?'} size={32} color="#3A3F45" presence="online" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-medium">{account?.pseudo}</span>
            <span className="text-xs text-fg-3">{roleLabel}</span>
          </div>
          <button type="button" aria-label="Paramètres" onClick={() => go('settings')} className="icon-btn plain" style={{ width: 36, height: 36 }}>
            <Settings {...ICON} />
          </button>
        </div>
      </div>
    </nav>
  );
}
