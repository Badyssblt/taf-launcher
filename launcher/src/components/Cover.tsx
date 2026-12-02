import type { Game } from '../lib/api';

type CoverGame = Pick<Game, 'slug' | 'name' | 'coverBg' | 'coverFg'> & Partial<Pick<Game, 'bannerUrl'>>;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Code court affiche en haut de la jaquette : initiales si plusieurs mots, sinon les trois premieres lettres. */
export function gameCode(name: string): string {
  const words = name.trim().split(/\s+/).filter((w) => w.length > 2 || /\d/.test(w));
  const code = words.length > 1 ? words.slice(0, 3).map((w) => w[0]).join('') : (words[0] ?? name).slice(0, 3);
  return code.toUpperCase();
}

/** Jaquette generee (disque, horizon, lignes) a partir des deux couleurs du jeu ; une image de banniere la remplace. */
export function Cover({ game, height = 150, label }: { game: CoverGame; height?: number; label?: string }) {
  if (game.bannerUrl) {
    return <img src={game.bannerUrl} alt="" draggable={false} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />;
  }
  const h = hash(game.slug || game.name);
  // Le disque reste a droite du code affiche en haut a gauche.
  const cx = 100 + (h % 100);
  const cy = 40 + ((h >>> 8) % 30);
  const r = 20 + ((h >>> 16) % 26);
  const horizon = Math.round(height * (0.47 + ((h >>> 24) % 20) / 100));
  const { coverBg: bg, coverFg: fg } = game;
  return (
    <svg viewBox={`0 0 240 ${height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }}>
      <rect width="240" height={height} fill={bg} />
      <circle cx={cx} cy={cy} r={r} fill={fg} fillOpacity={0.9} />
      <rect x="0" y={horizon} width="240" height={height} fill={bg} />
      <g stroke={fg} strokeOpacity={0.55} strokeWidth={1.2}>
        {[0, 9, 20, 35].map((d) => (
          <line key={d} x1="0" x2="240" y1={horizon + d} y2={horizon + d} />
        ))}
      </g>
      <text x="14" y="24" fill={fg} fontFamily="Martian Mono Variable, monospace" fontSize="11" letterSpacing="1">
        {label ?? gameCode(game.name)}
      </text>
    </svg>
  );
}

/** Bandeau large de la fiche d'un jeu : etoiles, anneaux et astre, composes a partir des deux couleurs du jeu. */
export function Banner({ game, label }: { game: CoverGame; label: string }) {
  if (game.bannerUrl) {
    return <img src={game.bannerUrl} alt="" draggable={false} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />;
  }
  const h = hash(game.slug || game.name);
  const cx = 760 + (h % 520);
  const r = 90 + ((h >>> 8) % 60);
  const dots = Array.from({ length: 12 }, (_, i) => {
    const k = hash(`${game.slug}${i}`);
    return { x: (k % 1400) + 20, y: ((k >>> 10) % 260) + 20, r: 1 + ((k >>> 20) % 8) / 5 };
  });
  const { coverBg: bg, coverFg: fg } = game;
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <span style={{ position: 'absolute', left: 32, top: 28, zIndex: 1, color: fg, fontFamily: 'Martian Mono Variable, monospace', fontSize: 13, letterSpacing: 2 }}>{label}</span>
      <svg viewBox="0 0 1440 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%' }}>
      <rect width="1440" height="300" fill={bg} />
      <g fill={fg} fillOpacity={0.85}>
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.r} />
        ))}
      </g>
      <ellipse cx={cx} cy="190" rx={r * 2.4} ry={r * 0.52} fill="none" stroke={fg} strokeOpacity={0.35} strokeWidth={1.5} />
      <ellipse cx={cx} cy="190" rx={r * 1.8} ry={r * 0.38} fill="none" stroke={fg} strokeOpacity={0.5} strokeWidth={1.5} />
      <circle cx={cx} cy="190" r={r} fill={fg} />
      <path d={`M${cx - r} 190a${r} ${r} 0 0 0 ${r * 2} 0`} fill={bg} fillOpacity={0.28} />
      <circle cx={cx - r * 1.8} cy="150" r="16" fill={fg} fillOpacity={0.9} />
      </svg>
    </div>
  );
}

/** Vignette carree ou allongee d'une jaquette (listes, tableaux). */
export function CoverThumb({ game, width = 48, height = 30 }: { game: CoverGame; width?: number; height?: number }) {
  return (
    <span style={{ display: 'block', width, height, borderRadius: 6, overflow: 'hidden', flex: 'none' }}>
      <Cover game={game} label="" />
    </span>
  );
}
