import type { Channel, Game, Release } from './api';
import { channelFor, releaseFor, useStore } from '../store';

export const channelLabel: Record<Channel, string> = { stable: 'Stable', beta: 'Bêta', dev: 'Dev' };

export interface GameState {
  game: Game;
  channel: Channel;
  release: Release | null;
  installedVersion: string | undefined;
  isInstalled: boolean;
  hasUpdate: boolean;
  busy: boolean;
  running: boolean;
  /** Action principale du bouton : installer, mettre a jour, jouer, arreter ou annuler. */
  primary: { kind: 'cancel' | 'stop' | 'install' | 'update' | 'play'; label: string; disabled: boolean; run: () => void };
  hint: string;
}

/** Etat derive d'un jeu : canal choisi, build cible, installe ou non, et ce que fait le gros bouton. */
export function useGameState(slug: string): GameState | null {
  const s = useStore();
  const game = s.games.find((g) => g.slug === slug);
  if (!game) return null;
  const channel = channelFor(game, s.channels);
  const release = releaseFor(game, channel);
  const installedVersion = s.installed[slug];
  const isInstalled = installedVersion !== undefined;
  const hasUpdate = isInstalled && release !== null && release.version !== installedVersion;
  const busy = s.progress[slug] !== undefined;
  const running = s.running[slug] === true;

  let primary: GameState['primary'];
  if (busy) primary = { kind: 'cancel', label: 'Annuler', disabled: false, run: () => void s.cancel(slug) };
  else if (running) primary = { kind: 'stop', label: 'Arrêter', disabled: false, run: () => void s.stop(slug) };
  else if (!isInstalled) primary = { kind: 'install', label: release ? 'Installer' : 'Bientôt disponible', disabled: !release, run: () => void s.install(slug) };
  else if (hasUpdate) primary = { kind: 'update', label: 'Mettre à jour', disabled: false, run: () => void s.install(slug) };
  else primary = { kind: 'play', label: 'Jouer', disabled: false, run: () => void s.play(slug) };

  const hint = busy
    ? 'Installation en cours'
    : running
      ? `Session en cours · ${channelLabel[channel]} ${installedVersion ?? ''}`.trim()
      : release
        ? `Canal ${channelLabel[channel]} · ${release.version}`
        : 'Aucun build publié';

  return { game, channel, release, installedVersion, isInstalled, hasUpdate, busy, running, primary, hint };
}
