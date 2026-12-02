import { AlertCircle, Check, Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Cover } from '../components/Cover';
import { PageHeader } from '../components/PageHeader';
import { Avatar, Button, Field, Panel, StatusDot } from '../components/ui';
import { ApiError, api, type Game, type GameMode, type GameStatus, type Member } from '../lib/api';
import { modeLabel, useStore } from '../store';

const SWATCHES = [
  { bg: '#1E1B3A', fg: '#B4A8FF', label: 'Violet nuit' },
  { bg: '#23404E', fg: '#9CC6D8', label: 'Bleu brume' },
  { bg: '#4E3829', fg: '#E6BD93', label: 'Terre' },
  { bg: '#2C4629', fg: '#BCDE94', label: 'Forêt' },
  { bg: '#3E1F1F', fg: '#F2A493', label: 'Brique' },
  { bg: '#2B2D30', fg: '#C9CDD2', label: 'Graphite' },
];
const ENGINES = ['Godot', 'Unity', 'Unreal', 'LÖVE', 'PICO-8', 'Autre'];
const STATUSES: { value: GameStatus; label: string }[] = [
  { value: 'published', label: 'Publié' },
  { value: 'beta', label: 'Bêta' },
  { value: 'dev', label: 'En dev' },
  { value: 'proto', label: 'Prototype' },
];
const MODES: { value: GameMode; label: string; help: string }[] = [
  { value: 'solo', label: 'Solo', help: 'Un seul joueur' },
  { value: 'coop', label: 'Coop en ligne', help: 'Parties entre amis' },
  { value: 'local', label: 'Local', help: 'Même écran, plusieurs manettes' },
];
type Access = 'all' | 'select' | 'me';
const ACCESS: { value: Access; label: string; help: (n: number) => string }[] = [
  { value: 'all', label: 'Tous mes amis', help: (n) => `Les ${n} membres verront le jeu dès sa publication.` },
  { value: 'select', label: 'Amis choisis', help: () => 'Idéal pour une phase de test fermée.' },
  { value: 'me', label: 'Moi seulement', help: () => 'Le jeu reste invisible des autres, comme un brouillon.' },
];

const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const errText = (e: unknown) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Erreur');

export function GameForm({ id }: { id?: string }) {
  const s = useStore();
  const editing = id !== undefined;
  const [members, setMembers] = useState<Member[]>([]);
  const [loaded, setLoaded] = useState(!editing);
  const [existing, setExisting] = useState<Game | null>(null);
  const [f, setF] = useState({
    name: '', genre: '', engine: 'Unreal', description: '', swatch: 0, bannerUrl: '', githubRepo: '', executable: '',
    launchArgs: '-AccountID={accountId} -AccountName={pseudo} -Ticket={ticket}', status: 'dev' as GameStatus, mode: 'solo' as GameMode,
    maxPlayers: 4, access: 'select' as Access,
  });
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    void (async () => {
      try {
        const ms = await api.admin.members();
        setMembers(ms);
        if (!editing) return;
        const [games, access] = await Promise.all([api.admin.games(), api.admin.gameAccess(id!)]);
        const g = games.find((x) => x.id === id);
        if (!g) return setServerError('Jeu introuvable');
        setExisting(g);
        const sw = SWATCHES.findIndex((x) => x.bg.toLowerCase() === g.coverBg.toLowerCase());
        setF({
          name: g.name, genre: g.genre, engine: g.engine || 'Autre', description: g.description, swatch: sw < 0 ? 0 : sw, bannerUrl: g.bannerUrl,
          githubRepo: g.githubRepo, executable: g.executable, launchArgs: g.launchArgs, status: g.status, mode: g.mode, maxPlayers: g.maxPlayers,
          access: !g.published ? 'me' : g.isPublic ? 'all' : 'select',
        });
        setPicked(Object.fromEntries(access.accountIds.map((a) => [a, true])));
        setLoaded(true);
      } catch (e) {
        setServerError(errText(e));
      }
    })();
  }, [editing, id]);

  const friends = members.filter((m) => m.role !== 'admin' || m.id !== s.account?.id);
  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e['name'] = 'Donnez un nom au jeu, il s’affichera sur sa carte.';
    if (f.githubRepo && !/^[\w.-]+\/[\w.-]+$/.test(f.githubRepo.trim())) e['repo'] = 'Utilisez le format proprietaire/depot, par exemple Badyssblt/taf.';
    if (f.executable && /(^|[\\/])\.\.([\\/]|$)|^([a-zA-Z]:|[\\/])/.test(f.executable)) e['exe'] = 'Chemin relatif au dossier du jeu, sans « .. ».';
    return e;
  }, [f]);
  const show = (k: string) => (touched[k] || submitted) && errors[k];
  const cover = SWATCHES[f.swatch]!;

  async function submit() {
    setSubmitted(true);
    setServerError('');
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      const body = {
        name: f.name.trim(), genre: f.genre.trim(), engine: f.engine, description: f.description.trim(), coverBg: cover.bg, coverFg: cover.fg,
        bannerUrl: f.bannerUrl.trim(), githubRepo: f.githubRepo.trim(), executable: f.executable.trim(), launchArgs: f.launchArgs.trim(),
        status: f.status, mode: f.mode, maxPlayers: f.mode === 'solo' ? 1 : f.maxPlayers,
        published: f.access !== 'me', isPublic: f.access === 'all',
      };
      const game = editing ? await api.admin.updateGame(id!, body) : await api.admin.createGame({ slug: slugify(f.name) || 'jeu', ...body });
      await api.admin.setGameAccess(game.id, f.access === 'select' ? Object.keys(picked).filter((k) => picked[k]) : []);
      await s.refreshCatalog();
      s.notify(editing ? `${game.name} est à jour` : `${game.name} a été ajouté`);
      s.go('admin');
    } catch (e) {
      setServerError(errText(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id) return;
    try {
      await api.admin.deleteGame(id);
      await s.refreshCatalog();
      s.notify('Jeu supprimé');
      s.go('admin');
    } catch (e) {
      setServerError(errText(e));
    }
  }

  const preview: Game = { ...(existing ?? ({} as Game)), slug: existing?.slug ?? (slugify(f.name) || 'apercu'), name: f.name || 'Nom du jeu', coverBg: cover.bg, coverFg: cover.fg, bannerUrl: f.bannerUrl, status: f.status, mode: f.mode, maxPlayers: f.maxPlayers };
  const errKeys = Object.keys(errors);
  const ErrorLine = ({ k }: { k: string }) =>
    show(k) ? (
      <span id={`e-${k}`} className="err">
        <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" />
        {errors[k]}
      </span>
    ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader back="admin" backLabel="Administration" crumbs={[{ label: 'Administration', to: 'admin' }, { label: editing ? 'Modifier un jeu' : 'Ajouter un jeu' }]} />

      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 px-8 pb-16 pt-8">
        <div>
          <h1 className="text-[32px] font-bold tracking-[-0.02em]">{editing ? (existing?.name ?? 'Modifier un jeu') : 'Ajouter un jeu'}</h1>
          <p className="mt-1 text-fg-2">Le jeu apparaît dans la bibliothèque des membres à qui vous donnez l’accès. Seul le nom est obligatoire.</p>
        </div>

        {submitted && errKeys.length > 0 && (
          <div role="alert" className="flex flex-col gap-1.5 rounded-xl border border-[var(--danger-border)] px-[18px] py-4">
            <strong className="font-semibold">Il manque {errKeys.length === 1 ? 'une information' : `${errKeys.length} informations`} avant d’enregistrer :</strong>
            <ul className="m-0 pl-[18px]">
              {errKeys.map((k) => (
                <li key={k}><a href={`#f-${k}`}>{errors[k]}</a></li>
              ))}
            </ul>
          </div>
        )}
        {serverError && <div role="alert" className="err">{serverError}</div>}

        {!loaded ? (
          <Panel className="p-8 text-center text-fg-2">Chargement…</Panel>
        ) : (
          <div className="flex flex-wrap items-start gap-8">
            <form noValidate onSubmit={(e) => e.preventDefault()} className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
              <Panel className="flex flex-col gap-[18px] p-6">
                <h2 className="h3">Informations</h2>
                <Field label="Nom du jeu *" htmlFor="f-name">
                  <input id="f-name" className="field" value={f.name} onChange={(e) => set('name', e.target.value)} onBlur={() => setTouched({ ...touched, name: true })} aria-invalid={!!show('name')} aria-describedby="e-name" autoComplete="off" />
                  <ErrorLine k="name" />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Genre" htmlFor="f-genre">
                    <input id="f-genre" className="field" value={f.genre} onChange={(e) => set('genre', e.target.value)} placeholder="Ex. Roguelite, Puzzle" />
                  </Field>
                  <Field label="Moteur" htmlFor="f-engine">
                    <select id="f-engine" className="field" value={ENGINES.includes(f.engine) ? f.engine : 'Autre'} onChange={(e) => set('engine', e.target.value)}>
                      {ENGINES.map((e) => <option key={e}>{e}</option>)}
                    </select>
                  </Field>
                </div>
                <Field label="Description courte" htmlFor="f-desc" hint={`${f.description.length} / 280 caractères · affichée en haut de la fiche du jeu`}>
                  <textarea id="f-desc" className="field" rows={3} maxLength={280} value={f.description} onChange={(e) => set('description', e.target.value)} />
                </Field>
                <Field label="Statut" htmlFor="f-status" hint="Affiché sur la carte du jeu.">
                  <select id="f-status" className="field" value={f.status} onChange={(e) => set('status', e.target.value as GameStatus)}>
                    {STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                  </select>
                </Field>
              </Panel>

              <Panel className="flex flex-col gap-[18px] p-6">
                <h2 className="h3">Visuels</h2>
                <div className="flex flex-col gap-2">
                  <span id="l-couleur" className="lbl">Couleur de la jaquette générée</span>
                  <span className="hint">Utilisée tant qu’aucune image n’est ajoutée.</span>
                  <div role="group" aria-labelledby="l-couleur" className="flex flex-wrap gap-2.5">
                    {SWATCHES.map((sw, i) => (
                      <button key={sw.label} type="button" className="swatch" aria-pressed={f.swatch === i} aria-label={sw.label} onClick={() => set('swatch', i)} style={{ background: sw.bg }} />
                    ))}
                  </div>
                </div>
                <Field label="Image de jaquette (adresse)" htmlFor="f-banner" hint="Facultatif. PNG ou JPG en ligne, 1600 × 1000 px conseillé.">
                  <input id="f-banner" className="field" value={f.bannerUrl} onChange={(e) => set('bannerUrl', e.target.value)} placeholder="https://…" />
                </Field>
              </Panel>

              <Panel className="flex flex-col gap-[18px] p-6">
                <h2 className="h3">Builds</h2>
                <Field label="Dépôt GitHub des releases" htmlFor="f-repo" hint="Les versions du jeu sont lues depuis les releases de ce dépôt public.">
                  <input id="f-repo" className="field mono !text-[13px]" value={f.githubRepo} onChange={(e) => set('githubRepo', e.target.value)} onBlur={() => setTouched({ ...touched, repo: true })} placeholder="Badyssblt/taf" aria-invalid={!!show('repo')} aria-describedby="e-repo" />
                  <ErrorLine k="repo" />
                </Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Exécutable à lancer" htmlFor="f-exe">
                    <input id="f-exe" className="field mono !text-[13px]" value={f.executable} onChange={(e) => set('executable', e.target.value)} onBlur={() => setTouched({ ...touched, exe: true })} placeholder="Game.exe" aria-invalid={!!show('exe')} aria-describedby="e-exe" />
                    <ErrorLine k="exe" />
                  </Field>
                  <Field label="Arguments de lancement" htmlFor="f-args" hint="{accountId} {pseudo} {ticket}">
                    <input id="f-args" className="field mono !text-[13px]" value={f.launchArgs} onChange={(e) => set('launchArgs', e.target.value)} />
                  </Field>
                </div>
              </Panel>

              <Panel className="flex flex-col gap-[18px] p-6">
                <h2 id="s-multi" className="h3">Multijoueur</h2>
                <div role="radiogroup" aria-labelledby="s-multi" className="grid grid-cols-3 gap-2.5">
                  {MODES.map((m) => (
                    <label key={m.value} className="opt">
                      <input type="radio" name="mode" checked={f.mode === m.value} onChange={() => set('mode', m.value)} />
                      <span className="flex flex-col gap-0.5"><span className="font-semibold">{m.label}</span><span className="hint">{m.help}</span></span>
                    </label>
                  ))}
                </div>
                {f.mode !== 'solo' && (
                  <div className="flex flex-col gap-1.5">
                    <span id="l-joueurs" className="lbl">Joueurs maximum</span>
                    <div role="group" aria-labelledby="l-joueurs" className="inline-flex w-fit items-center overflow-hidden rounded-[10px] border border-line">
                      <button type="button" aria-label="Un joueur de moins" disabled={f.maxPlayers <= 2} onClick={() => set('maxPlayers', f.maxPlayers - 1)} className="grid h-10 w-11 place-items-center border-0 bg-transparent"><Minus size={16} strokeWidth={1.75} /></button>
                      <output aria-live="polite" className="mono w-12 text-center text-sm">{f.maxPlayers}</output>
                      <button type="button" aria-label="Un joueur de plus" disabled={f.maxPlayers >= 64} onClick={() => set('maxPlayers', f.maxPlayers + 1)} className="grid h-10 w-11 place-items-center border-0 bg-transparent"><Plus size={16} strokeWidth={1.75} /></button>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel className="flex flex-col gap-[18px] p-6">
                <h2 id="s-acces" className="h3">Qui peut voir et jouer</h2>
                <div role="radiogroup" aria-labelledby="s-acces" className="flex flex-col gap-2.5">
                  {ACCESS.map((a) => (
                    <label key={a.value} className="opt">
                      <input type="radio" name="acces" checked={f.access === a.value} onChange={() => set('access', a.value)} />
                      <span className="flex flex-col gap-0.5"><span className="font-semibold">{a.label}</span><span className="hint">{a.help(members.length)}</span></span>
                    </label>
                  ))}
                </div>
                {f.access === 'select' && (
                  <fieldset className="m-0 rounded-xl border border-line px-4 py-1">
                    <legend className="sr-only">Membres ayant accès</legend>
                    {friends.length === 0 && <p className="py-3 text-[13px] text-fg-3">Aucun autre membre pour l’instant.</p>}
                    {friends.map((m) => (
                      <label key={m.id} className="row-line flex min-h-[52px] cursor-pointer items-center gap-3">
                        <input type="checkbox" checked={!!picked[m.id]} onChange={() => setPicked({ ...picked, [m.id]: !picked[m.id] })} className="size-[18px]" style={{ accentColor: 'var(--accent-text)' }} />
                        <Avatar name={m.pseudo} size={30} />
                        <span className="flex-1 font-medium">{m.pseudo}</span>
                        <span className="hint">{m.role === 'tester' ? 'Testeur' : m.role === 'admin' ? 'Admin' : 'Ami'}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
              </Panel>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                {editing && (
                  <span className="mr-auto">
                    {confirmDelete ? (
                      <span role="alert" className="inline-flex items-center gap-2">
                        <Button size="sm" onClick={() => setConfirmDelete(false)}>Annuler</Button>
                        <Button size="sm" variant="danger" onClick={() => void remove()}>Supprimer {existing?.name}</Button>
                      </span>
                    ) : (
                      <Button size="sm" onClick={() => setConfirmDelete(true)}>Supprimer le jeu</Button>
                    )}
                  </span>
                )}
                <Button onClick={() => s.go('admin')}>Annuler</Button>
                <Button variant="primary" loading={saving} onClick={() => void submit()}>
                  <Check size={16} strokeWidth={1.75} />
                  {editing ? 'Enregistrer' : 'Ajouter le jeu'}
                </Button>
              </div>
            </form>

            <aside aria-label="Aperçu" className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
              <h2 className="h3 !text-[15px]">Aperçu dans la bibliothèque</h2>
              <Panel as="div" className="flex flex-col gap-2.5 p-4">
                <span className="block w-full overflow-hidden rounded-[10px]" style={{ aspectRatio: '16 / 10' }}>
                  <Cover game={preview} />
                </span>
                <span className="font-display text-base font-semibold">{preview.name}</span>
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg-2">
                  <StatusDot status={f.status} />
                  <span className="text-fg-3">{modeLabel({ mode: f.mode, maxPlayers: f.maxPlayers })}</span>
                </span>
              </Panel>
              <p className="hint m-0">
                {f.access === 'all' ? `Visible par les ${members.length} membres.` : f.access === 'me' ? 'Invisible des autres membres (brouillon).' : `Visible par ${Object.values(picked).filter(Boolean).length} membre(s) choisi(s).`}
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
