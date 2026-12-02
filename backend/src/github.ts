import type { Config } from './config.js';

export type Channel = 'stable' | 'beta' | 'dev';

export interface ReleaseInfo {
  version: string;
  tag: string;
  channel: Channel;
  notes: string;
  publishedAt: string | null;
  manifestUrl: string;
  htmlUrl: string;
  /** Taille totale des archives du build, en octets. */
  size: number;
}
export interface LatestReleases {
  stable: ReleaseInfo | null;
  beta: ReleaseInfo | null;
  dev: ReleaseInfo | null;
  /** Historique, du plus recent au plus ancien (tous canaux). */
  releases: ReleaseInfo[];
}

interface GhRelease {
  tag_name: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  html_url: string;
  assets: { name: string; size: number; browser_download_url: string }[];
}

/**
 * Canal d'un build d'apres son tag : un suffixe `-dN` (ou `-devN`) = dev ; une pre-release ou un suffixe `-bN`
 * (ou `-betaN`) = beta ; sinon stable.
 */
export function channelOf(tag: string, prerelease: boolean): Channel {
  if (/-d(?:ev)?\.?\d*$/i.test(tag)) return 'dev';
  if (prerelease || /-b(?:eta)?\.?\d*$/i.test(tag)) return 'beta';
  return 'stable';
}

/** Canaux qu'un role peut voir : les amis n'ont que le canal stable, testeurs et admins tous. */
export function allowedChannels(role: 'user' | 'tester' | 'admin'): Channel[] {
  return role === 'user' ? ['stable'] : ['stable', 'beta', 'dev'];
}

export function filterReleases(all: LatestReleases | null, role: 'user' | 'tester' | 'admin'): LatestReleases | null {
  if (!all) return null;
  const ok = new Set(allowedChannels(role));
  return {
    stable: all.stable,
    beta: ok.has('beta') ? all.beta : null,
    dev: ok.has('dev') ? all.dev : null,
    releases: all.releases.filter((r) => ok.has(r.channel)),
  };
}

/**
 * Convention de release d'un jeu : un tag GitHub = une version (le "v" initial est retire), l'asset
 * `manifest.json` decrit les fichiers (voir tools/make-release.mjs). Le canal se deduit du tag (voir channelOf).
 */
export class GithubReleases {
  private cache = new Map<string, { at: number; value: LatestReleases }>();

  constructor(private config: Config, private fetchImpl: typeof fetch = fetch) {}

  async latest(repo: string): Promise<LatestReleases | null> {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return null;
    const hit = this.cache.get(repo);
    const ttl = this.config.GITHUB_CACHE_SECONDS * 1000;
    if (hit && Date.now() - hit.at < ttl) return hit.value;
    try {
      const headers: Record<string, string> = {
        accept: 'application/vnd.github+json',
        'user-agent': 'taf-launcher-backend',
      };
      if (this.config.GITHUB_TOKEN) headers['authorization'] = `Bearer ${this.config.GITHUB_TOKEN}`;
      const res = await this.fetchImpl(`https://api.github.com/repos/${repo}/releases?per_page=30`, { headers });
      if (!res.ok) throw new Error(`GitHub ${res.status}`);
      const releases = (await res.json()) as GhRelease[];
      const value = this.pick(releases);
      this.cache.set(repo, { at: Date.now(), value });
      return value;
    } catch {
      // En cas d'erreur (quota, reseau) on garde la derniere valeur connue, meme perimee.
      return hit?.value ?? null;
    }
  }

  private pick(releases: GhRelease[]): LatestReleases {
    const toInfo = (r: GhRelease): ReleaseInfo | null => {
      const manifest = r.assets.find((a) => a.name === 'manifest.json');
      if (!manifest) return null;
      return {
        version: r.tag_name.replace(/^v/, ''),
        tag: r.tag_name,
        channel: channelOf(r.tag_name, r.prerelease),
        notes: r.body ?? '',
        publishedAt: r.published_at,
        manifestUrl: manifest.browser_download_url,
        htmlUrl: r.html_url,
        size: r.assets.filter((a) => /\.part\d+$/.test(a.name)).reduce((s, a) => s + a.size, 0),
      };
    };
    const all = releases
      .filter((r) => !r.draft)
      .map(toInfo)
      .filter((r): r is ReleaseInfo => r !== null);
    const first = (c: Channel) => all.find((r) => r.channel === c) ?? null;
    return { stable: first('stable'), beta: first('beta'), dev: first('dev'), releases: all };
  }
}
