import { ArrowRight, Download, FolderOpen, Play, Plus, RefreshCw, Search, Square, Star, Users } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { Cover } from '../components/Cover';
import { Button, IconButton, Notes, Segmented, StatusDot } from '../components/ui';
import type { Channel, Game } from '../lib/api';
import { formatBytes, formatDate, formatLast, formatPlaytime } from '../lib/format';
import { channelLabel, useGameState } from '../lib/gameState';
import { native } from '../lib/native';
import { modeLabel, releaseFor, useStore, type Filter, type Sort } from '../store';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tous' },
  { key: 'multi', label: 'Multijoueur' },
  { key: 'published', label: 'Publiés' },
  { key: 'beta', label: 'Bêta' },
  { key: 'dev', label: 'En dev' },
  { key: 'proto', label: 'Prototypes' },
];
const matches = (g: Game, f: Filter) => f === 'all' || (f === 'multi' ? g.mode !== 'solo' : g.status === f);

export function Library() {
  const s = useStore();
  const { games, filter, query, sort, favorites, playtime, installed, channels, account } = s;
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    const out = games.filter((g) => matches(g, filter) && (!q || [g.name, g.genre, g.engine].some((v) => v.toLowerCase().includes(q))));
    const latest = (g: Game) => Math.max(0, ...(g.latest?.releases ?? []).map((r) => Date.parse(r.publishedAt ?? '') || 0));
    const by: Record<Sort, (a: Game, b: Game) => number> = {
      recent: (a, b) => (playtime[b.slug]?.last ?? 0) - (playtime[a.slug]?.last ?? 0) || a.name.localeCompare(b.name),
      name: (a, b) => a.name.localeCompare(b.name),
      build: (a, b) => latest(b) - latest(a),
      playtime: (a, b) => (playtime[b.slug]?.seconds ?? 0) - (playtime[a.slug]?.seconds ?? 0),
    };
    return [...out].sort(by[sort]);
  }, [games, filter, q, sort, playtime]);

  const updates = games.filter((g) => {
    const v = installed[g.slug];
    const r = releaseFor(g, s.channels[g.slug] ?? 'stable') ?? g.latest?.stable ?? null;
    return v !== undefined && r !== null && r.version !== v;
  }).length;
  const multi = games.filter((g) => g.mode !== 'solo').length;
  void channels;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-8 py-5">
        <div className="min-w-[200px] flex-1">
          <h1 className="text-2xl font-semibold">Bibliothèque</h1>
          <p className="mt-0.5 text-[13px] text-fg-2">
            {games.length} jeu{games.length > 1 ? 'x' : ''} · {multi} jouable{multi > 1 ? 's' : ''} en multi · {updates} mise{updates > 1 ? 's' : ''} à jour disponible{updates > 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex h-10 min-w-[200px] max-w-[320px] flex-[0_1_320px] items-center gap-2 rounded-[10px] border border-line bg-surface pl-3 pr-2 text-fg-3 focus-within:border-line-strong focus-within:shadow-[0_0_0_2px_var(--focus)]">
          <Search size={16} strokeWidth={1.75} />
          <label htmlFor="recherche" className="sr-only">
            Rechercher un jeu
          </label>
          <input
            id="recherche"
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => s.setQuery(e.target.value)}
            placeholder="Rechercher un jeu, un genre…"
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-3"
          />
          <kbd className="mono rounded-[5px] border border-line px-1.5 py-0.5 text-[11px] text-fg-3">Ctrl K</kbd>
        </div>
        {account?.role === 'admin' && (
          <Button onClick={() => s.go('admin/new')} className="bg-surface">
            <Plus size={16} strokeWidth={1.75} />
            Ajouter un jeu
          </Button>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-wrap">
        <section aria-label="Liste des jeux" className="flex min-w-0 flex-[999_1_480px] flex-col gap-5 px-8 pb-10 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Filtrer les jeux" className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button key={f.key} type="button" className="chip" aria-pressed={filter === f.key} onClick={() => s.setFilter(f.key)}>
                  {f.label}
                  <span className="chip-count">{games.filter((g) => matches(g, f.key)).length}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="tri" className="text-[13px] text-fg-2">
                Trier par
              </label>
              <select id="tri" value={sort} onChange={(e) => s.setSort(e.target.value as Sort)} className="h-[34px] rounded-lg border border-line bg-surface px-2.5 text-[13px]">
                <option value="recent">Joué récemment</option>
                <option value="name">Nom</option>
                <option value="build">Dernier build</option>
                <option value="playtime">Temps de jeu</option>
              </select>
            </div>
          </div>

          {games.length === 0 ? (
            <Empty title="Aucun jeu sur votre compte" text="Demandez un accès à l’administrateur." />
          ) : list.length === 0 ? (
            <Empty title="Aucun jeu ne correspond à ces critères" text="Vérifiez l’orthographe ou affichez tous les jeux." action={<Button onClick={() => { s.setQuery(''); s.setFilter('all'); }}>Réinitialiser les filtres</Button>} />
          ) : (
            <div className="grid gap-x-5 gap-y-6" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
              {list.map((g) => (
                <button key={g.slug} type="button" className="card flex flex-col gap-2.5 rounded-xl border-0 bg-transparent p-0 text-left" aria-pressed={g.slug === s.selected} onClick={() => s.select(g.slug)} onDoubleClick={() => s.openGame(g.slug)}>
                  <span className="cover relative block w-full overflow-hidden rounded-[10px]" style={{ aspectRatio: '16 / 10' }}>
                    <Cover game={g} />
                    {favorites[g.slug] && (
                      <span className="absolute right-2 top-2 inline-flex size-[26px] items-center justify-center rounded-[7px] bg-[rgba(10,11,12,0.6)] text-[#f5f5f2]">
                        <Star size={14} fill="currentColor" strokeWidth={1.75} />
                        <span className="sr-only">Favori</span>
                      </span>
                    )}
                  </span>
                  <span className="flex flex-col gap-1 px-0.5">
                    <span className="card-title font-display text-base font-semibold">{g.name}</span>
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg-2">
                      <StatusDot status={g.status} />
                      <span className="inline-flex items-center gap-1.5 text-fg-3">
                        <Users size={14} strokeWidth={1.75} />
                        {modeLabel(g)}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {s.selected && <DetailPanel slug={s.selected} />}
      </div>
    </div>
  );
}

function Empty({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong px-6 py-14 text-center">
      <p className="m-0 text-[15px] font-semibold">{title}</p>
      <p className="m-0 max-w-[360px] text-fg-2">{text}</p>
      {action}
    </div>
  );
}

function DetailPanel({ slug }: { slug: string }) {
  const s = useStore();
  const st = useGameState(slug);
  if (!st) return null;
  const { game, channel, release, installedVersion, hasUpdate, primary, running } = st;
  const fav = !!s.favorites[slug];
  const pt = s.playtime[slug];
  const history = (game.latest?.releases ?? []).slice(0, 2);
  const PrimaryIcon = primary.kind === 'install' ? Download : primary.kind === 'update' ? RefreshCw : primary.kind === 'stop' || primary.kind === 'cancel' ? Square : Play;

  return (
    <aside aria-label="Détails du jeu sélectionné" className="flex min-w-0 max-w-full flex-[1_1_380px] flex-col gap-5 border-l border-line bg-surface p-6">
      <div className="relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: '16 / 9' }}>
        <Cover game={game} height={135} label={`${game.name.slice(0, 3).toUpperCase()} · ${game.engine || 'JEU'}`} />
      </div>

      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h2 className="text-[26px] font-semibold leading-[1.1]">{game.name}</h2>
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-fg-2">
            <StatusDot status={game.status} />
            {game.genre && <span>{game.genre}</span>}
            <span>{modeLabel(game)}</span>
          </span>
        </div>
        <IconButton label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={fav} onClick={() => s.toggleFavorite(slug)}>
          <Star size={18} strokeWidth={1.75} fill={fav ? 'currentColor' : 'none'} />
        </IconButton>
        <IconButton label="Ouvrir le dossier du jeu" disabled={installedVersion === undefined} onClick={() => native.openFolder(slug, s.libraryDir).catch((e) => s.notify(String(e), 'error'))}>
          <FolderOpen size={18} strokeWidth={1.75} />
        </IconButton>
      </div>

      <div className="flex flex-col gap-2">
        <span id="canal-label" className="text-xs font-medium text-fg-2">Canal de build</span>
        <Segmented
          label="Canal de build"
          value={channel}
          onChange={(c: Channel) => s.setChannel(slug, c)}
          options={(['stable', 'beta', 'dev'] as const).map((c) => {
            const r = game.latest?.[c] ?? null;
            return { value: c, label: channelLabel[c], sub: r ? r.version : 'aucun build', disabled: !r };
          })}
        />
      </div>

      {hasUpdate && release && (
        <div role="status" className="flex items-center gap-3 rounded-[10px] border border-banner-line bg-banner py-3 pl-3.5 pr-3 text-accent-text">
          <Download size={18} strokeWidth={1.75} />
          <div className="flex min-w-0 flex-1 flex-col text-fg">
            <span className="text-[13px] font-semibold">Mise à jour {release.version} disponible</span>
            <span className="text-xs text-fg-2">{release.size > 0 ? formatBytes(release.size) : 'Taille inconnue'} · installée : {installedVersion}</span>
          </div>
          <Button size="sm" onClick={primary.run} className="text-fg">Mettre à jour</Button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Button size="lg" variant={primary.kind === 'stop' ? 'running' : primary.kind === 'cancel' ? 'secondary' : 'primary'} disabled={primary.disabled} onClick={primary.run} className="!h-[52px] w-full !text-[17px] !rounded-xl font-display">
          <PrimaryIcon size={16} fill={primary.kind === 'play' || primary.kind === 'stop' || primary.kind === 'cancel' ? 'currentColor' : 'none'} strokeWidth={1.75} />
          {primary.label}
        </Button>
        <Button onClick={() => s.openGame(slug)} className="h-11 w-full text-[13px]">
          Fiche du jeu
          <ArrowRight size={16} strokeWidth={1.75} />
        </Button>
        <p aria-live="polite" className="m-0 text-center text-xs text-fg-3">{st.hint}</p>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line">
        {[
          ['Temps de jeu', pt ? formatPlaytime(pt.seconds) : '0 min'],
          ['Dernière session', formatLast(pt?.last)],
          ['Taille du build', release && release.size > 0 ? formatBytes(release.size) : '—'],
          ['Sessions', String(pt?.sessions ?? 0)],
        ].map(([k, v]) => (
          <div key={k} className="bg-surface px-3.5 py-3">
            <dt className="text-xs text-fg-3">{k}</dt>
            <dd className="m-0 mt-0.5 text-[15px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      {history.length > 0 && (
        <section aria-labelledby="notes-title" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 id="notes-title" className="font-sans text-sm font-semibold tracking-normal">Notes de version</h3>
            <button type="button" onClick={() => s.openGame(slug, 'notes')} className="border-0 bg-transparent p-0 text-[13px] font-medium text-accent-text">
              Tout l’historique
            </button>
          </div>
          <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
            {history.map((r) => (
              <li key={r.tag} className="relative flex flex-col gap-1 pl-3.5">
                <span aria-hidden="true" className="absolute left-0 top-[7px] size-1.5 rounded-full bg-line-strong" />
                <span className="flex items-baseline gap-2.5">
                  <span className="mono text-[11px] font-medium">{r.version}</span>
                  <span className="text-xs text-fg-3">{formatDate(r.publishedAt)}</span>
                </span>
                {r.notes.trim() ? <Notes text={r.notes} /> : <span className="text-[13px] text-fg-3">Pas de notes pour cette version.</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
      {running && <span className="sr-only">Le jeu est en cours d’exécution</span>}
    </aside>
  );
}
