import { Check, KeyRound, Plus, Shield } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CoverThumb } from '../components/Cover';
import { PageHeader } from '../components/PageHeader';
import { Avatar, Button, Field, IconButton, Panel } from '../components/ui';
import { ApiError, api, type Game, type Member, type Role } from '../lib/api';
import { formatDate, formatLast } from '../lib/format';
import { statusLabel, useStore } from '../store';

type Tab = 'games' | 'members';
type AdminGame = Game & { accessCount: number };
const ROLES: { value: Role; label: string }[] = [
  { value: 'user', label: 'Ami' },
  { value: 'tester', label: 'Testeur' },
  { value: 'admin', label: 'Admin' },
];
const errText = (e: unknown) => (e instanceof ApiError ? e.message : e instanceof Error ? e.message : 'Erreur');

export function AdminConsole() {
  const s = useStore();
  const [tab, setTab] = useState<Tab>('games');
  const [games, setGames] = useState<AdminGame[] | null>(null);
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [g, m] = await Promise.all([api.admin.games() as Promise<AdminGame[]>, api.admin.members()]);
      setGames(g);
      setMembers(m);
      setError('');
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => void load(), [load]);

  const tabs: { key: Tab; label: string; count: number | undefined }[] = [
    { key: 'games', label: 'Jeux', count: games?.length },
    { key: 'members', label: 'Membres et rôles', count: members?.length },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <PageHeader back="library" crumbs={[{ label: 'Bibliothèque', to: 'library' }, { label: 'Administration' }]}>
        <span className="chip-role admin">
          <Shield size={14} strokeWidth={1.75} />
          Admin
        </span>
      </PageHeader>

      <div className="mx-auto flex w-full max-w-[1376px] flex-col gap-6 px-8 pb-16 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[32px] font-bold tracking-[-0.02em]">Administration</h1>
            <p className="mt-0.5 text-fg-2">Visible uniquement par vous. Vos amis ne voient ni cette page, ni les boutons qui y mènent.</p>
          </div>
          <Button variant="primary" onClick={() => s.go('admin/new')}>
            <Plus size={16} strokeWidth={1.75} />
            Ajouter un jeu
          </Button>
        </div>

        <dl className="m-0 grid gap-3" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          {[['Jeux', games?.length], ['Membres', members?.length]].map(([k, v]) => (
            <Panel key={String(k)} as="div" className="!rounded-xl p-4">
              <dt className="text-xs text-fg-3">{k}</dt>
              <dd className="m-0 mt-0.5 font-display text-[26px] font-semibold">{v ?? '—'}</dd>
            </Panel>
          ))}
        </dl>

        <div role="tablist" aria-label="Sections d'administration" className="flex flex-wrap gap-x-7 gap-y-1 border-b border-line">
          {tabs.map((t) => (
            <button key={t.key} type="button" role="tab" id={`adm-${t.key}`} aria-selected={tab === t.key} aria-controls="adm-panel" className="tab" onClick={() => setTab(t.key)}>
              {t.label}
              {t.count !== undefined && <span className="count">{t.count}</span>}
            </button>
          ))}
        </div>

        {error && <div role="alert" className="err">{error}</div>}

        <div id="adm-panel" role="tabpanel" aria-labelledby={`adm-${tab}`} className="flex flex-col gap-5">
          {tab === 'games' && <GamesTab games={games} />}
          {tab === 'members' && <MembersTab members={members} reload={load} />}
        </div>
      </div>
    </div>
  );
}

function GamesTab({ games }: { games: AdminGame[] | null }) {
  const s = useStore();
  if (!games) return <Panel className="p-8 text-center text-fg-2">Chargement…</Panel>;
  if (games.length === 0) return <Panel className="p-8 text-center text-fg-2">Aucun jeu pour l’instant. Ajoutez le premier.</Panel>;
  return (
    <div className="panel overflow-x-auto">
      <table>
        <caption className="sr-only">Vos jeux</caption>
        <thead>
          <tr>
            {['Jeu', 'Statut', 'Dernier build', 'Accès'].map((h) => (
              <th key={h} scope="col">{h}</th>
            ))}
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {games.map((g) => {
            const live = s.games.find((x) => x.slug === g.slug);
            const last = live?.latest?.releases[0];
            const access = !g.published ? 'Moi seulement' : g.isPublic ? 'Tous les amis' : `Membres choisis (${g.accessCount})`;
            return (
              <tr key={g.id}>
                <td>
                  <span className="flex items-center gap-3">
                    <CoverThumb game={g} />
                    <span className="font-semibold">{g.name}</span>
                  </span>
                </td>
                <td>{statusLabel[g.status]}</td>
                <td>
                  {last ? (
                    <>
                      <span className="mono text-xs">{last.version}</span> <span className="text-xs text-fg-3">· {formatDate(last.publishedAt)}</span>
                    </>
                  ) : (
                    <span className="text-fg-3">Aucun build</span>
                  )}
                </td>
                <td className="text-fg-2">{access}</td>
                <td className="whitespace-nowrap text-right">
                  <Button size="sm" onClick={() => s.go(`admin/edit/${g.id}`)} aria-label={`Modifier ${g.name}`}>Modifier</Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MembersTab({ members, reload }: { members: Member[] | null; reload: () => Promise<void> }) {
  const me = useStore((s) => s.account);
  const notify = useStore((s) => s.notify);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [created, setCreated] = useState<{ pseudo: string; password: string } | null>(null);
  const [form, setForm] = useState({ pseudo: '', email: '', role: 'user' as Role });
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function setRole(m: Member, role: Role) {
    try {
      await api.admin.updateMember(m.id, { role });
      await reload();
    } catch (e) {
      notify(errText(e), 'error');
    }
  }
  async function remove(m: Member) {
    try {
      await api.admin.deleteMember(m.id);
      setConfirm(null);
      await reload();
    } catch (e) {
      notify(errText(e), 'error');
    }
  }
  async function resetPassword(m: Member) {
    try {
      const r = await api.admin.updateMember(m.id, { generatePassword: true });
      if (r.temporaryPassword) setCreated({ pseudo: m.pseudo, password: r.temporaryPassword });
    } catch (e) {
      notify(errText(e), 'error');
    }
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setBusy(true);
    try {
      const r = await api.admin.createMember({ pseudo: form.pseudo.trim(), email: form.email.trim(), role: form.role });
      setCreated({ pseudo: r.pseudo, password: r.temporaryPassword });
      setForm({ pseudo: '', email: '', role: 'user' });
      await reload();
    } catch (ex) {
      setFormError(errText(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start gap-5">
      <div className="panel min-w-0 flex-[999_1_620px] overflow-x-auto">
        {!members ? (
          <p className="p-8 text-center text-fg-2">Chargement…</p>
        ) : (
          <table>
            <caption className="sr-only">Membres de Mirador</caption>
            <thead>
              <tr>
                {['Membre', 'Rôle', 'Jeux accessibles', 'Dernière connexion'].map((h) => (
                  <th key={h} scope="col">{h}</th>
                ))}
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const isMe = m.id === me?.id;
                return (
                  <tr key={m.id}>
                    <td>
                      <span className="flex items-center gap-2.5">
                        <Avatar name={m.pseudo} size={32} />
                        <span>
                          <span className="font-semibold">{m.pseudo}</span>
                          {m.disabled && <span className="ml-2 text-xs text-fg-3">désactivé</span>}
                          <span className="block text-xs text-fg-3">{m.email}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      {isMe ? (
                        <span className="chip-role admin">Admin · vous</span>
                      ) : (
                        <>
                          <label htmlFor={`role-${m.id}`} className="sr-only">Rôle de {m.pseudo}</label>
                          <select id={`role-${m.id}`} className="field !h-9 !w-[150px] !text-[13px]" value={m.role} onChange={(e) => void setRole(m, e.target.value as Role)}>
                            {ROLES.map((r) => (
                              <option key={r.value} value={r.value}>{r.label}</option>
                            ))}
                          </select>
                        </>
                      )}
                    </td>
                    <td className="text-fg-2">{m.gameCount} jeu{m.gameCount > 1 ? 'x' : ''}</td>
                    <td className="text-fg-2">{formatLast(m.lastLoginAt ? Date.parse(m.lastLoginAt) : null)}</td>
                    <td className="whitespace-nowrap text-right">
                      {!isMe && confirm !== m.id && (
                        <span className="inline-flex items-center gap-2">
                          <IconButton label={`Nouveau mot de passe pour ${m.pseudo}`} onClick={() => void resetPassword(m)} style={{ width: 36, height: 36, borderRadius: 8 }}>
                            <KeyRound size={16} strokeWidth={1.75} />
                          </IconButton>
                          <Button size="sm" onClick={() => setConfirm(m.id)}>Retirer</Button>
                        </span>
                      )}
                      {confirm === m.id && (
                        <span role="alert" className="inline-flex items-center gap-2">
                          <span className="text-[13px]">Retirer {m.pseudo} ?</span>
                          <Button size="sm" onClick={() => setConfirm(null)}>Annuler</Button>
                          <Button size="sm" variant="danger" onClick={() => void remove(m)}>Retirer {m.pseudo}</Button>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <aside className="panel flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-5" aria-labelledby="roles-t">
        <h2 id="roles-t" className="h3 !text-[15px]">Ce que permet chaque rôle</h2>
        <dl className="m-0 flex flex-col gap-3 text-[13px]">
          <div><dt className="font-semibold">Ami</dt><dd className="m-0 text-fg-2">Joue aux jeux partagés avec lui, sur le canal Stable.</dd></div>
          <div><dt className="font-semibold">Testeur</dt><dd className="m-0 text-fg-2">En plus : canaux Bêta et Dev.</dd></div>
          <div><dt className="font-semibold">Admin</dt><dd className="m-0 text-fg-2">Tout : ajouter des jeux, gérer les membres.</dd></div>
        </dl>

        <form onSubmit={create} className="flex flex-col gap-3 border-t border-line pt-4">
          <h3 className="font-sans text-sm font-semibold tracking-normal">Ajouter un membre</h3>
          <Field label="Pseudo" htmlFor="nm-pseudo" hint="3 à 24 caractères : lettres, chiffres, _ ou -">
            <input id="nm-pseudo" className="field" value={form.pseudo} onChange={(e) => setForm({ ...form, pseudo: e.target.value })} required autoComplete="off" />
          </Field>
          <Field label="E-mail" htmlFor="nm-email">
            <input id="nm-email" className="field" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="off" />
          </Field>
          <Field label="Rôle" htmlFor="nm-role">
            <select id="nm-role" className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </Field>
          {formError && <span role="alert" className="err">{formError}</span>}
          <Button type="submit" variant="primary" loading={busy}>Créer le compte</Button>
        </form>

        {created && (
          <div role="status" className="flex flex-col gap-2 rounded-[10px] border border-banner-line bg-banner p-3.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold"><Check size={16} strokeWidth={1.75} className="text-accent-text" /> Mot de passe temporaire de {created.pseudo}</span>
            <code className="mono select-all rounded-md bg-surface px-3 py-2 text-[15px]">{created.password}</code>
            <span className="hint">Affiché une seule fois. Le membre devra le changer à sa première connexion.</span>
            <Button size="sm" onClick={() => setCreated(null)}>Fermer</Button>
          </div>
        )}
      </aside>
    </div>
  );
}
