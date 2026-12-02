/** Marque Mirador : un M avec une fente de visee, sur une pastille vert fluo (voir docs/DESIGN.md). */
const M_PATH =
  'M6 8H19L25.16 17H6Z M38.84 17L45 8H58V17Z M6 21.5H28.24L32 27L35.76 21.5H58V58H46V30L32 50L18 30V58H6Z';

export function MiradorMark({ size = 30, label }: { size?: number; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ flex: 'none' }}>
      <rect width="64" height="64" rx="15" fill="var(--accent)" />
      <g transform="translate(32 32) scale(0.64) translate(-32 -33)">
        <path d={M_PATH} fill="var(--accent-ink)" />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <MiradorMark size={30} />
      <span className="font-display text-[18px] font-semibold tracking-[-0.005em]">Mirador</span>
    </div>
  );
}
