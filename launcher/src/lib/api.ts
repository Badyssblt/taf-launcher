import { native } from './native';

export const API_URL: string = import.meta.env.VITE_API_URL ?? 'https://launcher.badyssblilita.fr';

export type Role = 'user' | 'tester' | 'admin';
export type Channel = 'stable' | 'beta' | 'dev';
export type GameStatus = 'published' | 'beta' | 'dev' | 'proto';
export type GameMode = 'solo' | 'coop' | 'local';

export interface Account {
  id: string;
  pseudo: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
}
export interface Release {
  version: string;
  tag: string;
  channel: Channel;
  notes: string;
  publishedAt: string | null;
  manifestUrl: string;
  htmlUrl: string;
  size: number;
}
export interface Latest {
  stable: Release | null;
  beta: Release | null;
  dev: Release | null;
  releases: Release[];
}
export interface Game {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconUrl: string;
  bannerUrl: string;
  executable: string;
  launchArgs: string;
  githubRepo: string;
  published: boolean;
  isPublic: boolean;
  genre: string;
  engine: string;
  status: GameStatus;
  mode: GameMode;
  maxPlayers: number;
  coverBg: string;
  coverFg: string;
  latest: Latest | null;
}

/** Donnees d'un jeu envoyees par l'administration (creation et modification). */
export type GameInput = Partial<
  Pick<Game, 'name' | 'description' | 'executable' | 'launchArgs' | 'githubRepo' | 'published' | 'isPublic' | 'genre' | 'engine' | 'status' | 'mode' | 'maxPlayers' | 'coverBg' | 'coverFg' | 'iconUrl' | 'bannerUrl'>
> & { slug?: string };

export interface Member extends Account {
  disabled: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  gameCount: number;
}
export interface NewsItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  gameSlug: string | null;
}
export interface Ticket {
  ticket: string;
  args: string[];
}

interface Session {
  accessToken: string;
  refreshToken: string;
  account: Account;
}

export class ApiError extends Error {
  constructor(message: string, public status = 0, public code = '') {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSessionLost: (() => void) | null = null;

export const setOnSessionLost = (fn: () => void) => (onSessionLost = fn);

async function raw(method: string, path: string, body?: unknown, auth = true): Promise<Response> {
  try {
    return await fetch(API_URL + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(auth && accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Serveur injoignable. Vérifie ta connexion.', 0, 'network');
  }
}

async function storeSession(s: Session) {
  accessToken = s.accessToken;
  refreshToken = s.refreshToken;
  await native.tokenSave(s.refreshToken);
}

async function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    if (!refreshToken) return false;
    try {
      const res = await raw('POST', '/api/auth/refresh', { refreshToken }, false);
      if (!res.ok) return false;
      await storeSession((await res.json()) as Session);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.code === 'network') throw e;
      return false;
    }
  })().finally(() => (refreshing = null));
  return refreshing;
}

async function request<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  let res = await raw(method, path, body, auth);
  if (res.status === 401 && auth && refreshToken) {
    if (await refresh()) res = await raw(method, path, body, auth);
    else {
      onSessionLost?.();
      throw new ApiError('Session expirée', 401, 'session');
    }
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
  if (!res.ok) throw new ApiError(json.message ?? `Erreur ${res.status}`, res.status, json.error ?? '');
  return json as T;
}

export const api = {
  async login(login: string, password: string): Promise<Account> {
    const s = await request<Session>('POST', '/api/auth/login', { login, password }, false);
    await storeSession(s);
    return s.account;
  },
  /** Reprend la session enregistree dans le trousseau Windows. Renvoie null s'il n'y en a pas. */
  async resume(): Promise<Account | null> {
    refreshToken = await native.tokenLoad();
    if (!refreshToken) return null;
    if (!(await refresh())) {
      await native.tokenClear();
      refreshToken = null;
      return null;
    }
    return request<Account>('GET', '/api/me');
  },
  async logout() {
    if (refreshToken) await request('POST', '/api/auth/logout', { refreshToken }, false).catch(() => {});
    accessToken = refreshToken = null;
    await native.tokenClear();
  },
  async changePassword(currentPassword: string, newPassword: string): Promise<Account> {
    const s = await request<Session>('POST', '/api/me/password', { currentPassword, newPassword });
    await storeSession(s);
    return s.account;
  },
  games: () => request<Game[]>('GET', '/api/games'),
  news: () => request<NewsItem[]>('GET', '/api/news'),
  ticket: (slug: string) => request<Ticket>('POST', `/api/games/${encodeURIComponent(slug)}/ticket`),

  // ---- Administration (role admin) ----
  admin: {
    games: () => request<Game[]>('GET', '/api/admin/games'),
    createGame: (g: GameInput) => request<Game>('POST', '/api/admin/games', g),
    updateGame: (id: string, g: GameInput) => request<Game>('PATCH', `/api/admin/games/${id}`, g),
    deleteGame: (id: string) => request<void>('DELETE', `/api/admin/games/${id}`),
    gameAccess: (id: string) => request<{ accountIds: string[] }>('GET', `/api/admin/games/${id}/access`),
    setGameAccess: (id: string, accountIds: string[]) => request<{ ok: boolean }>('PUT', `/api/admin/games/${id}/access`, { accountIds }),
    members: () => request<Member[]>('GET', '/api/admin/accounts'),
    createMember: (m: { pseudo: string; email: string; role: Role }) =>
      request<Member & { temporaryPassword: string }>('POST', '/api/admin/accounts', m),
    updateMember: (id: string, m: { role?: Role; disabled?: boolean; generatePassword?: boolean }) =>
      request<Member & { temporaryPassword?: string }>('PATCH', `/api/admin/accounts/${id}`, m),
    deleteMember: (id: string) => request<void>('DELETE', `/api/admin/accounts/${id}`),
  },
};
