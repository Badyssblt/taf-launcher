import { Minus, Square, X } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { inTauri } from '../lib/native';

const win = () => (inTauri ? getCurrentWindow() : null);

/** Barre de fenetre sans bordure : zone de deplacement et boutons Windows, aucun element de marque (la marque est dans la barre laterale). */
export function TitleBar() {
  const btn = 'grid h-8 w-11 place-items-center text-fg-3 transition-colors hover:bg-hover hover:text-fg';
  return (
    <header data-tauri-drag-region className="flex h-8 shrink-0 items-center justify-between border-b border-line bg-surface">
      <span data-tauri-drag-region className="pl-3 font-mono text-[11px] text-fg-3">
        Mirador
      </span>
      <div className="flex">
        <button className={btn} onClick={() => win()?.minimize()} aria-label="Réduire">
          <Minus size={15} strokeWidth={1.75} />
        </button>
        <button className={btn} onClick={() => win()?.toggleMaximize()} aria-label="Agrandir">
          <Square size={12} strokeWidth={1.75} />
        </button>
        <button className={`${btn} hover:!bg-[#d92d20] hover:!text-white`} onClick={() => win()?.close()} aria-label="Fermer">
          <X size={15} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}
