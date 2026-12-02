import { X } from 'lucide-react';
import { CoverThumb } from '../components/Cover';
import { Button, Panel, ProgressBar } from '../components/ui';
import type { Channel, Game } from '../lib/api';
import { formatBytes, formatEta, formatSpeed } from '../lib/format';
import { channelLabel } from '../lib/gameState';
import { channelFor, releaseFor, useStore } from '../store';

const phaseLabel: Record<string, string> = {
  checking: 'Préparation',
  verifying: 'Vérification des fichiers',
  downloading: 'Téléchargement',
  finalizing: 'Finalisation',
};

function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <header className="border-b border-line px-8 py-5">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-0.5 text-[13px] text-fg-2">{sub}</p>
    </header>
  );
}

/** Tous les builds : ce qui est installe et le dernier build de chaque canal, jeu par jeu. */
export function Builds() {
  const s = useStore();
  const rows = s.games;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageTitle title="Builds" sub="Version installée et derniers builds publiés pour chaque jeu." />
      <div className="px-8 py-6">
        {rows.length === 0 ? (
          <Panel className="p-8 text-center text-fg-2">Aucun jeu sur votre compte.</Panel>
        ) : (
          <div className="panel overflow-x-auto">
            <table>
              <caption className="sr-only">Builds par jeu</caption>
              <thead>
                <tr>
                  <th scope="col">Jeu</th>
                  <th scope="col">Installé</th>
                  {(['stable', 'beta', 'dev'] as const).map((c) => (
                    <th key={c} scope="col">{channelLabel[c]}</th>
                  ))}
                  <th scope="col"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((g) => (
                  <BuildsRow key={g.slug} g={g} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function BuildsRow({ g }: { g: Game }) {
  const s = useStore();
  const installed = s.installed[g.slug];
  const current = releaseFor(g, channelFor(g, s.channels));
  const hasUpdate = installed !== undefined && current !== null && current.version !== installed;
  return (
    <tr>
      <td>
        <span className="flex items-center gap-3">
          <CoverThumb game={g} />
          <span className="font-semibold">{g.name}</span>
        </span>
      </td>
      <td className="mono text-xs">{installed ?? <span className="font-sans text-fg-3">Non installé</span>}</td>
      {(['stable', 'beta', 'dev'] as Channel[]).map((c) => {
        const r = g.latest?.[c] ?? null;
        return (
          <td key={c} className={r ? 'mono text-xs' : 'text-fg-3'}>
            {r ? r.version : 'aucun build'}
          </td>
        );
      })}
      <td className="text-right">
        <Button size="sm" variant={hasUpdate ? 'primary' : 'secondary'} onClick={() => s.openGame(g.slug, 'builds')}>
          {hasUpdate ? 'Mettre à jour' : 'Détails'}
        </Button>
      </td>
    </tr>
  );
}

/** Telechargements en cours et mises a jour disponibles. */
export function Downloads() {
  const s = useStore();
  const active = Object.values(s.progress);
  const updates = s.games.filter((g) => {
    const v = s.installed[g.slug];
    const r = releaseFor(g, channelFor(g, s.channels));
    return v !== undefined && r !== null && r.version !== v && !s.progress[g.slug];
  });
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageTitle title="Téléchargements" sub={active.length ? `${active.length} en cours` : 'Aucun téléchargement en cours.'} />
      <div className="flex max-w-[900px] flex-col gap-8 px-8 py-6">
        {active.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {active.map((p) => {
              const g = s.games.find((x) => x.slug === p.slug);
              const eta = p.speed > 0 ? (p.total - p.done) / p.speed : 0;
              return (
                <li key={p.slug} className="panel flex items-center gap-4 p-4">
                  {g && <CoverThumb game={g} width={64} height={40} />}
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13px]">
                      <span className="truncate">
                        <span className="font-semibold">{g?.name ?? p.slug}</span>
                        <span className="text-fg-3"> · {phaseLabel[p.phase] ?? p.phase}</span>
                      </span>
                      <span className="mono text-xs text-fg-2">
                        {p.total > 0 && `${formatBytes(p.done)} / ${formatBytes(p.total)}`}
                        {p.phase === 'downloading' && p.speed > 0 && ` · ${formatSpeed(p.speed)}`}
                        {p.phase === 'downloading' && eta > 0 && ` · ${formatEta(eta)}`}
                      </span>
                    </div>
                    <div role="progressbar" aria-label={`Téléchargement de ${g?.name ?? p.slug}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.total ? Math.round((p.done / p.total) * 100) : 0}>
                      <ProgressBar value={p.total ? p.done / p.total : 0} indeterminate={p.total === 0} />
                    </div>
                  </div>
                  <button type="button" aria-label={`Annuler ${g?.name ?? p.slug}`} onClick={() => void s.cancel(p.slug)} className="icon-btn plain">
                    <X size={18} strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <section aria-labelledby="maj-t" className="flex flex-col gap-3.5">
          <h2 id="maj-t" className="h3">Mises à jour disponibles</h2>
          {updates.length === 0 ? (
            <Panel className="p-6 text-[13px] text-fg-2">Tous vos jeux sont à jour.</Panel>
          ) : (
            <ul className="panel m-0 list-none px-4 py-0">
              {updates.map((g) => {
                const r = releaseFor(g, channelFor(g, s.channels))!;
                return (
                  <li key={g.slug} className="row-line flex flex-wrap items-center gap-4 py-3.5">
                    <CoverThumb game={g} />
                    <div className="min-w-[160px] flex-1">
                      <div className="font-semibold">{g.name}</div>
                      <div className="text-[13px] text-fg-3">
                        <span className="mono text-xs">{s.installed[g.slug]}</span> → <span className="mono text-xs">{r.version}</span>
                        {r.size > 0 && ` · ${formatBytes(r.size)}`}
                      </div>
                    </div>
                    <Button size="sm" variant="primary" onClick={() => void s.install(g.slug)}>Mettre à jour</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
