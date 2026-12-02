import { Download, FolderOpen, Pencil, Play, RefreshCw, ShieldCheck, Square, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Banner } from '../components/Cover';
import { PageHeader } from '../components/PageHeader';
import { Button, IconButton, Notes, Panel, StatusDot } from '../components/ui';
import { formatBytes, formatDate, formatLast, formatPlaytime } from '../lib/format';
import { channelLabel, useGameState } from '../lib/gameState';
import { native } from '../lib/native';
import { modeLabel, useStore, type GameTab } from '../store';
import type { Channel, Release } from '../lib/api';
import { gameCode } from '../components/Cover';

const TABS: { key: GameTab; label: string }[] = [
  { key: 'overview', label: 'Aperçu' },
  { key: 'notes', label: 'Notes de version' },
  { key: 'builds', label: 'Builds' },
  { key: 'settings', label: 'Paramètres' },
];

export function GamePage({ slug }: { slug: string }) {
  const s = useStore();
  const st = useGameState(slug);
  if (!st) return null;
  const { game, channel, release, installedVersion, primary } = st;
  const PrimaryIcon = primary.kind === 'install' ? Download : primary.kind === 'update' ? RefreshCw : primary.kind === 'stop' || primary.kind === 'cancel' ? Square : Play;
  const isAdmin = s.account?.role === 'admin';
  const code = gameCode(game.name);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader back="library" crumbs={[{ label: 'Bibliothèque', to: 'library' }, { label: game.name }]} />

      <div className="relative h-[300px] shrink-0 overflow-hidden border-b border-line">
        <Banner game={game} label={`${code} · ${(game.engine || 'JEU').toUpperCase()}${installedVersion ? ` · BUILD ${installedVersion}` : ''}`} />
      </div>

      <div className="mx-auto w-full max-w-[1376px] px-8 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-6 pb-2 pt-7">
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[13px] text-fg-2">
              <span className="text-fg"><StatusDot status={game.status} /></span>
              {game.genre && <span>{game.genre}</span>}
              <span className="inline-flex items-center gap-1.5">
                <Users size={14} strokeWidth={1.75} />
                {modeLabel(game)}
              </span>
            </div>
            <h1 className="text-[56px] font-semibold leading-none tracking-[-0.02em]">{game.name}</h1>
            {game.description && <p className="m-0 max-w-[620px] whitespace-pre-line text-[15px] text-fg-2">{game.description}</p>}
          </div>

          <div className="flex min-w-[300px] flex-col gap-2.5">
            <div className="flex gap-2">
              <Button size="lg" variant={primary.kind === 'stop' ? 'running' : primary.kind === 'cancel' ? 'secondary' : 'primary'} disabled={primary.disabled} onClick={primary.run} className="flex-1">
                <PrimaryIcon size={16} fill={primary.kind === 'play' || primary.kind === 'stop' || primary.kind === 'cancel' ? 'currentColor' : 'none'} strokeWidth={1.75} />
                {primary.label}
              </Button>
              {isAdmin && (
                <IconButton label="Gérer ce jeu (admin)" onClick={() => s.go(`admin/edit/${game.id}`)} style={{ width: 52, height: 52, borderRadius: 12 }}>
                  <Pencil size={18} strokeWidth={1.75} />
                </IconButton>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 text-[13px]">
              <label htmlFor="canal" className="inline-flex items-center gap-2 text-fg-3">Canal</label>
              <select id="canal" value={channel} onChange={(e) => s.setChannel(slug, e.target.value as Channel)} className="h-8 flex-1 rounded-lg border border-line bg-surface px-2 text-[13px]">
                {(['stable', 'beta', 'dev'] as const).map((c) => {
                  const r = game.latest?.[c] ?? null;
                  return (
                    <option key={c} value={c} disabled={!r}>
                      {channelLabel[c]} · {r ? r.version : 'aucun build'}
                    </option>
                  );
                })}
              </select>
              <span aria-live="polite" className="text-fg-3">{st.hint.startsWith('Canal') ? '' : st.hint}</span>
            </div>
          </div>
        </div>

        <div role="tablist" aria-label="Sections du jeu" className="mt-6 flex flex-wrap gap-x-7 gap-y-1 border-b border-line">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" id={`tab-${t.key}`} aria-selected={s.gameTab === t.key} aria-controls="panneau" className="tab" onClick={() => s.setGameTab(t.key)}>
              {t.label}
              {t.key === 'builds' && (game.latest?.releases.length ?? 0) > 0 && <span className="count">{game.latest!.releases.length}</span>}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-8 pt-7">
          <div id="panneau" role="tabpanel" aria-labelledby={`tab-${s.gameTab}`} className="flex min-w-0 flex-[999_1_640px] flex-col gap-7">
            {s.gameTab === 'overview' && <Overview slug={slug} />}
            {s.gameTab === 'notes' && <NotesTab slug={slug} />}
            {s.gameTab === 'builds' && <BuildsTab slug={slug} />}
            {s.gameTab === 'settings' && <SettingsTab slug={slug} />}
          </div>

          <aside aria-label="Informations" className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
            <Panel className="px-5 py-[18px]">
              <h2 className="h3 mb-2 !text-[15px]">Informations</h2>
              <dl className="m-0 text-[13px]">
                {([
                  ['Moteur', game.engine || '—'],
                  ['Genre', game.genre || '—'],
                  ['Canal', channelLabel[channel]],
                  ['Build installé', installedVersion ?? 'Non installé', true],
                  ['Taille', release && release.size > 0 ? formatBytes(release.size) : '—'],
                  ['Joueurs', game.mode === 'solo' ? 'Solo' : `1 à ${game.maxPlayers}, ${game.mode === 'coop' ? 'en ligne' : 'sur le même écran'}`],
                  ['Dernière session', formatLast(s.playtime[slug]?.last)],
                ] as [string, string, boolean?][]).map(([k, v, mono]) => (
                  <div key={k} className="row-line flex justify-between gap-3 py-[9px]">
                    <dt className="text-fg-3">{k}</dt>
                    <dd className={`m-0 text-right ${mono ? 'mono text-xs' : ''}`}>{v}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Overview({ slug }: { slug: string }) {
  const s = useStore();
  const st = useGameState(slug)!;
  const pt = s.playtime[slug];
  const latest = st.game.latest?.releases[0];
  return (
    <>
      <section aria-labelledby="stats-t" className="flex flex-col gap-3.5">
        <h2 id="stats-t" className="h3">Votre progression</h2>
        <dl className="m-0 grid gap-3" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {[
            ['Temps de jeu', pt ? formatPlaytime(pt.seconds) : '0 min'],
            ['Sessions', String(pt?.sessions ?? 0)],
            ['Dernière session', formatLast(pt?.last)],
          ].map(([k, v]) => (
            <Panel key={k} as="div" className="!rounded-xl p-4">
              <dt className="text-xs text-fg-3">{k}</dt>
              <dd className="m-0 mt-1 font-display text-[26px] font-semibold">{v}</dd>
            </Panel>
          ))}
        </dl>
        <p className="m-0 text-xs text-fg-3">Temps de jeu comptabilisé sur cet appareil.</p>
      </section>

      {latest && (
        <section aria-labelledby="dernier-t" className="flex flex-col gap-3.5">
          <h2 id="dernier-t" className="h3">Dernière version</h2>
          <Panel className="px-6 py-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="mono font-medium">{latest.version}</span>
              <span className="text-[13px] text-fg-3">{formatDate(latest.publishedAt)} · {channelLabel[latest.channel]}</span>
            </div>
            <div className="mt-2.5">{latest.notes.trim() ? <Notes text={latest.notes} /> : <span className="text-[13px] text-fg-3">Pas de notes pour cette version.</span>}</div>
          </Panel>
        </section>
      )}
    </>
  );
}

function NotesTab({ slug }: { slug: string }) {
  const s = useStore();
  const st = useGameState(slug)!;
  const releases = st.game.latest?.releases ?? [];
  if (releases.length === 0) return <Panel className="p-8 text-center text-fg-2">Aucune version publiée pour ce jeu.</Panel>;
  return (
    <ol className="m-0 flex list-none flex-col gap-4 p-0">
      {releases.map((r) => (
        <li key={r.tag} className="panel px-6 py-5">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="mono font-medium">{r.version}</span>
            <span className="text-[13px] text-fg-3">
              {formatDate(r.publishedAt)} · {channelLabel[r.channel]}
              {s.installed[slug] === r.version ? ' · installé' : ''}
            </span>
          </div>
          <div className="mt-2.5">{r.notes.trim() ? <Notes text={r.notes} /> : <span className="text-[13px] text-fg-3">Pas de notes pour cette version.</span>}</div>
        </li>
      ))}
    </ol>
  );
}

export function BuildRow({ slug, r, latestOfChannel }: { slug: string; r: Release; latestOfChannel: boolean }) {
  const s = useStore();
  const installed = s.installed[slug];
  const isActive = installed === r.version;
  const busy = s.progress[slug] !== undefined;
  const upgrade = installed !== undefined && !isActive && latestOfChannel;
  return (
    <tr>
      <td className="mono">{r.version}</td>
      <td>{channelLabel[r.channel]}</td>
      <td className="text-fg-2">{formatDate(r.publishedAt)}</td>
      <td className="text-fg-2">{r.size > 0 ? formatBytes(r.size) : '—'}</td>
      <td className={upgrade ? 'font-medium text-accent-text' : isActive ? '' : 'text-fg-3'}>{isActive ? 'Installé · actif' : upgrade ? 'Mise à jour' : 'Non installé'}</td>
      <td className="text-right">
        {isActive ? (
          <Button size="sm" disabled={busy || s.running[slug]} onClick={() => void s.uninstall(slug)}>Désinstaller</Button>
        ) : (
          <Button size="sm" variant={upgrade ? 'primary' : 'secondary'} disabled={busy} onClick={() => void s.install(slug, r)}>
            {upgrade ? 'Mettre à jour' : installed !== undefined ? 'Passer à cette version' : 'Installer'}
          </Button>
        )}
      </td>
    </tr>
  );
}

function BuildsTab({ slug }: { slug: string }) {
  const st = useGameState(slug)!;
  const releases = st.game.latest?.releases ?? [];
  if (releases.length === 0) return <Panel className="p-8 text-center text-fg-2">Aucun build publié pour ce jeu.</Panel>;
  const firstOf = (c: Channel) => releases.find((r) => r.channel === c)?.tag;
  return (
    <div className="panel overflow-x-auto">
      <table>
        <caption className="sr-only">Builds disponibles pour {st.game.name}</caption>
        <thead>
          <tr>
            {['Version', 'Canal', 'Date', 'Taille', 'État'].map((h) => (
              <th key={h} scope="col">{h}</th>
            ))}
            <th scope="col"><span className="sr-only">Action</span></th>
          </tr>
        </thead>
        <tbody>
          {releases.map((r) => (
            <BuildRow key={r.tag} slug={slug} r={r} latestOfChannel={firstOf(r.channel) === r.tag} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SettingsTab({ slug }: { slug: string }) {
  const s = useStore();
  const st = useGameState(slug)!;
  const [confirm, setConfirm] = useState(false);
  const dir = `${s.libraryDir}\\${slug}`;
  const row = 'row-line flex items-center gap-4 py-3.5';
  return (
    <Panel className="flex flex-col gap-5 p-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="args" className="text-xs font-medium text-fg-2">Arguments de lancement supplémentaires</label>
        <input id="args" className="field mono !text-[13px]" value={s.extraArgs[slug] ?? ''} onChange={(e) => s.setExtraArgs(slug, e.target.value)} placeholder="-windowed" spellCheck={false} />
        <span className="hint">Ajoutés à ceux du launcher (compte, ticket). Enregistrés sur cet appareil.</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="dossier" className="text-xs font-medium text-fg-2">Dossier d’installation</label>
        <input id="dossier" className="field mono !text-[13px]" value={dir} readOnly />
        <span className="hint">Modifiable dans les paramètres du launcher, pour tous les jeux.</span>
      </div>
      <ul className="m-0 list-none p-0">
        <li className={row}>
          <div className="flex-1"><div className="font-medium">Vérifier les fichiers</div><div className="text-[13px] text-fg-3">Contrôle chaque fichier et retélécharge ceux qui sont abîmés.</div></div>
          <Button size="sm" disabled={!st.isInstalled || st.busy || !st.release} onClick={() => void s.install(slug, undefined, true)}>
            <ShieldCheck size={16} strokeWidth={1.75} /> Vérifier
          </Button>
        </li>
        <li className={row}>
          <div className="flex-1"><div className="font-medium">Ouvrir le dossier du jeu</div></div>
          <Button size="sm" disabled={!st.isInstalled} onClick={() => native.openFolder(slug, s.libraryDir).catch((e) => s.notify(String(e), 'error'))}>
            <FolderOpen size={16} strokeWidth={1.75} /> Ouvrir
          </Button>
        </li>
        <li className={row}>
          <div className="flex-1"><div className="font-medium">Désinstaller</div><div className="text-[13px] text-fg-3">Supprime les fichiers du jeu de cet appareil.</div></div>
          {confirm ? (
            <span role="alert" className="inline-flex items-center gap-2">
              <Button size="sm" onClick={() => setConfirm(false)}>Annuler</Button>
              <Button size="sm" variant="danger" onClick={() => { setConfirm(false); void s.uninstall(slug); }}>Désinstaller {st.game.name}</Button>
            </span>
          ) : (
            <Button size="sm" disabled={!st.isInstalled || st.busy || st.running} onClick={() => setConfirm(true)}>
              <Trash2 size={16} strokeWidth={1.75} /> Désinstaller
            </Button>
          )}
        </li>
      </ul>
    </Panel>
  );
}
