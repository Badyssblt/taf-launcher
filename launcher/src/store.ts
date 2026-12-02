import { create } from 'zustand';
import { ApiError, api, setOnSessionLost, type Account, type Channel, type Game, type NewsItem, type Release } from './lib/api';
import { native, type InstallProgress } from './lib/native';
import { applyTheme, loadTheme, type Theme } from './lib/theme';

export type Filter = 'all' | 'multi' | 'published' | 'beta' | 'dev' | 'proto';
export type Sort = 'recent' | 'name' | 'build' | 'playtime';
export type GameTab = 'overview' | 'notes' | 'builds' | 'settings';
/** library | builds | downloads | settings | admin | admin/new | admin/edit/<id> | game/<slug> */
export type Page = string;

const ls = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* stockage indisponible : la valeur reste en memoire */
    }
  },
};

export interface Playtime {
  seconds: number;
  sessions: number;
  last: number | null;
}

export const releaseFor = (game: Game, channel: Channel): Release | null => game.latest?.[channel] ?? null;

/** Canal choisi pour un jeu : celui memorise s'il existe encore, sinon le premier canal qui a un build. */
export function channelFor(game: Game, prefs: Record<string, Channel>): Channel {
  const pref = prefs[game.slug];
  if (pref && releaseFor(game, pref)) return pref;
  return (['stable', 'beta', 'dev'] as const).find((c) => releaseFor(game, c)) ?? 'stable';
}

export const modeLabel = (g: Pick<Game, 'mode' | 'maxPlayers'>) =>
  g.mode === 'solo' ? 'Solo' : g.mode === 'coop' ? `Coop 1–${g.maxPlayers}` : `Local 2–${Math.max(2, g.maxPlayers)}`;

export const statusLabel: Record<Game['status'], string> = { published: 'Publié', beta: 'Bêta', dev: 'En dev', proto: 'Prototype' };

interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

interface State {
  phase: 'boot' | 'login' | 'password' | 'ready';
  account: Account | null;
  games: Game[];
  news: NewsItem[];
  installed: Record<string, string>;
  progress: Record<string, InstallProgress>;
  running: Record<string, boolean>;
  libraryDir: string;
  theme: Theme;
  page: Page;
  gameTab: GameTab;
  selected: string;
  filter: Filter;
  query: string;
  sort: Sort;
  favorites: Record<string, boolean>;
  channels: Record<string, Channel>;
  extraArgs: Record<string, string>;
  playtime: Record<string, Playtime>;
  toast: Toast | null;

  boot: () => Promise<void>;
  login: (login: string, password: string) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  refreshInstalled: () => Promise<void>;
  go: (page: Page) => void;
  openGame: (slug: string, tab?: GameTab) => void;
  setGameTab: (tab: GameTab) => void;
  select: (slug: string) => void;
  setFilter: (f: Filter) => void;
  setQuery: (q: string) => void;
  setSort: (s: Sort) => void;
  setTheme: (t: Theme) => void;
  toggleFavorite: (slug: string) => void;
  setChannel: (slug: string, channel: Channel) => void;
  setExtraArgs: (slug: string, args: string) => void;
  setLibraryDir: (dir: string) => Promise<void>;
  install: (slug: string, release?: Release, verify?: boolean) => Promise<void>;
  cancel: (slug: string) => Promise<void>;
  play: (slug: string) => Promise<void>;
  stop: (slug: string) => Promise<void>;
  uninstall: (slug: string) => Promise<void>;
  setProgress: (p: InstallProgress) => void;
  setRunning: (slug: string, running: boolean) => void;
  notify: (text: string, kind?: Toast['kind']) => void;
}

let toastSeq = 0;
const startedAt: Record<string, number> = {};
const msg = (e: unknown) => (e instanceof ApiError ? e.message : typeof e === 'string' ? e : e instanceof Error ? e.message : 'Erreur inconnue');

const initialTheme = loadTheme();
applyTheme(initialTheme);

export const useStore = create<State>((set, get) => ({
  phase: 'boot',
  account: null,
  games: [],
  news: [],
  installed: {},
  progress: {},
  running: {},
  libraryDir: ls.get<string>('libraryDir', ''),
  theme: initialTheme,
  page: 'library',
  gameTab: 'overview',
  selected: '',
  filter: 'all',
  query: '',
  sort: ls.get<Sort>('sort', 'recent'),
  favorites: ls.get<Record<string, boolean>>('favorites', {}),
  channels: ls.get<Record<string, Channel>>('channels', {}),
  extraArgs: ls.get<Record<string, string>>('extraArgs', {}),
  playtime: ls.get<Record<string, Playtime>>('playtime', {}),
  toast: null,

  notify(text, kind = 'info') {
    const id = ++toastSeq;
    set({ toast: { id, text, kind } });
    setTimeout(() => get().toast?.id === id && set({ toast: null }), kind === 'error' ? 6000 : 3500);
  },

  async boot() {
    setOnSessionLost(() => set({ phase: 'login', account: null }));
    try {
      if (!get().libraryDir) set({ libraryDir: await native.defaultLibraryDir() });
      const account = await api.resume();
      if (!account) return set({ phase: 'login' });
      set({ account, phase: account.mustChangePassword ? 'password' : 'ready' });
      if (!account.mustChangePassword) await Promise.all([get().refreshCatalog(), get().refreshInstalled()]);
    } catch (e) {
      set({ phase: 'login' });
      get().notify(msg(e), 'error');
    }
  },

  async login(login, password) {
    const account = await api.login(login, password);
    set({ account, phase: account.mustChangePassword ? 'password' : 'ready', page: 'library' });
    if (!account.mustChangePassword) await Promise.all([get().refreshCatalog(), get().refreshInstalled()]);
  },

  async changePassword(current, next) {
    const account = await api.changePassword(current, next);
    set({ account, phase: 'ready' });
    await Promise.all([get().refreshCatalog(), get().refreshInstalled()]);
  },

  async logout() {
    await api.logout();
    set({ account: null, phase: 'login', games: [], news: [], page: 'library', selected: '' });
  },

  async refreshCatalog() {
    try {
      const [games, news] = await Promise.all([api.games(), api.news()]);
      const { selected, page } = get();
      set({ games, news, selected: games.some((g) => g.slug === selected) ? selected : (games[0]?.slug ?? '') });
      if (page.startsWith('game/') && !games.some((g) => g.slug === page.slice(5))) set({ page: 'library' });
    } catch (e) {
      get().notify(msg(e), 'error');
    }
  },

  async refreshInstalled() {
    const { libraryDir } = get();
    if (!libraryDir) return;
    const list = await native.installedGames(libraryDir).catch(() => []);
    set({ installed: Object.fromEntries(list.map((g) => [g.slug, g.version])) });
  },

  go: (page) => set({ page }),
  openGame: (slug, tab = 'overview') => set({ page: `game/${slug}`, gameTab: tab, selected: slug }),
  setGameTab: (gameTab) => set({ gameTab }),
  select: (selected) => set({ selected }),
  setFilter: (filter) => set({ filter }),
  setQuery: (query) => set({ query }),
  setSort(sort) {
    set({ sort });
    ls.set('sort', sort);
  },
  setTheme(theme) {
    applyTheme(theme);
    set({ theme });
  },

  toggleFavorite(slug) {
    const favorites = { ...get().favorites, [slug]: !get().favorites[slug] };
    set({ favorites });
    ls.set('favorites', favorites);
  },
  setChannel(slug, channel) {
    const channels = { ...get().channels, [slug]: channel };
    set({ channels });
    ls.set('channels', channels);
  },
  setExtraArgs(slug, args) {
    const extraArgs = { ...get().extraArgs, [slug]: args };
    set({ extraArgs });
    ls.set('extraArgs', extraArgs);
  },

  async setLibraryDir(dir) {
    set({ libraryDir: dir });
    ls.set('libraryDir', dir);
    await get().refreshInstalled();
  },

  async install(slug, release, verify = false) {
    const { games, channels, libraryDir, progress } = get();
    const game = games.find((g) => g.slug === slug);
    const target = release ?? (game ? releaseFor(game, channelFor(game, channels)) : null);
    if (!game || !target) return get().notify('Aucune version disponible', 'error');
    if (progress[slug]) return;
    set({ progress: { ...progress, [slug]: { slug, phase: 'checking', done: 0, total: 0, speed: 0, file: '' } } });
    try {
      await native.installGame(slug, target.manifestUrl, libraryDir, verify);
      get().notify(`${game.name} ${target.version} est installé`);
    } catch (e) {
      const text = msg(e);
      if (text !== 'Annulé') get().notify(text, 'error');
    } finally {
      const { [slug]: _gone, ...rest } = get().progress;
      set({ progress: rest });
      await get().refreshInstalled();
    }
  },

  async cancel(slug) {
    await native.cancelInstall(slug).catch(() => {});
  },

  async play(slug) {
    const { games, libraryDir, extraArgs } = get();
    const game = games.find((g) => g.slug === slug);
    if (!game) return;
    try {
      const t = await api.ticket(slug);
      const extra = (extraArgs[slug] ?? '').split(/\s+/).filter(Boolean);
      await native.launchGame(slug, libraryDir, game.executable, [...t.args, ...extra]);
      startedAt[slug] = Date.now();
      set({ running: { ...get().running, [slug]: true } });
    } catch (e) {
      get().notify(msg(e), 'error');
    }
  },

  async stop(slug) {
    try {
      await native.stopGame(slug);
    } catch (e) {
      get().notify(msg(e), 'error');
    }
  },

  async uninstall(slug) {
    try {
      await native.uninstallGame(slug, get().libraryDir);
      await get().refreshInstalled();
      get().notify('Jeu désinstallé');
    } catch (e) {
      get().notify(msg(e), 'error');
    }
  },

  setProgress: (p) => {
    if (p.phase === 'done') return;
    // On n'ajoute une entree que pour une installation que l'on connait (evite les evenements tardifs).
    if (get().progress[p.slug]) set({ progress: { ...get().progress, [p.slug]: p } });
  },

  setRunning(slug, running) {
    set({ running: { ...get().running, [slug]: running } });
    if (running || startedAt[slug] === undefined) return;
    // Fin de session : on cumule la duree jouee (stockee sur cet appareil).
    const seconds = Math.round((Date.now() - startedAt[slug]!) / 1000);
    delete startedAt[slug];
    const prev = get().playtime[slug] ?? { seconds: 0, sessions: 0, last: null };
    const playtime = { ...get().playtime, [slug]: { seconds: prev.seconds + seconds, sessions: prev.sessions + 1, last: Date.now() } };
    set({ playtime });
    ls.set('playtime', playtime);
  },
}));
