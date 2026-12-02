import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { Fragment } from 'react';
import { useStore } from '../store';
import { Avatar } from './ui';
import { MiradorMark } from './Logo';

/** En-tete des pages plein ecran (fiche d'un jeu, administration) : retour, fil d'Ariane, theme, profil. */
export function PageHeader({ back, backLabel = 'Bibliothèque', crumbs, children }: { back: string; backLabel?: string; crumbs: { label: string; to?: string }[]; children?: React.ReactNode }) {
  const { go, theme, setTheme, account } = useStore();
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-8 py-3.5">
      <MiradorMark size={32} label="Mirador" />
      <button type="button" className="btn btn-secondary sm" onClick={() => go(back)}>
        <ArrowLeft size={16} strokeWidth={1.75} />
        {backLabel}
      </button>
      <nav aria-label="Fil d'Ariane" className="min-w-0 flex-[1_1_200px] text-[13px] text-fg-3">
        {crumbs.map((c, i) => (
          <Fragment key={c.label}>
            {i > 0 && <span aria-hidden="true" className="mx-1.5">/</span>}
            {c.to ? (
              <button type="button" onClick={() => go(c.to!)} className="border-0 bg-transparent p-0 text-fg-3 hover:text-fg">
                {c.label}
              </button>
            ) : (
              <span aria-current="page" className="text-fg">{c.label}</span>
            )}
          </Fragment>
        ))}
      </nav>
      {children}
      <div role="group" aria-label="Thème" className="seg" style={{ display: 'inline-flex', gap: 2, padding: 3 }}>
        {([['dark', 'Thème sombre', Moon], ['light', 'Thème clair', Sun]] as const).map(([value, label, Icon]) => (
          <button key={value} type="button" aria-pressed={theme === value} aria-label={label} onClick={() => setTheme(value)} className="inline-flex h-8 w-9 items-center justify-center">
            <Icon size={16} strokeWidth={1.75} />
          </button>
        ))}
      </div>
      <Avatar name={account?.pseudo ?? '?'} size={36} color="#3A3F45" presence="online" />
    </header>
  );
}
