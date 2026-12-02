import { AlertCircle } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { MiradorMark } from '../components/Logo';
import { Button, Field } from '../components/ui';
import { useStore } from '../store';

function AuthShell({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid flex-1 place-items-center overflow-y-auto bg-bg px-6">
      <div className="w-full max-w-[340px]">
        <div className="mb-8 flex items-center gap-3">
          <MiradorMark size={40} />
          <span className="font-display text-[22px] font-semibold tracking-[-0.005em]">Mirador</span>
        </div>
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{title}</h1>
        {hint && <p className="mt-2 text-[14px] text-fg-2">{hint}</p>}
        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
}

function useSubmit(fn: () => Promise<void>) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await fn();
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }
  return { error, loading, onSubmit };
}

const ErrorLine = ({ text, id }: { text: string; id: string }) =>
  text ? (
    <span id={id} role="alert" className="err">
      <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" />
      {text}
    </span>
  ) : null;

export function Login() {
  const login = useStore((s) => s.login);
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const { error, loading, onSubmit } = useSubmit(() => login(id.trim(), pw));
  return (
    <AuthShell title="Connexion" hint="Les comptes sont créés par un administrateur.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Pseudo ou e-mail" htmlFor="login">
          <input id="login" className="field" value={id} onChange={(e) => setId(e.target.value)} autoFocus autoComplete="username" required aria-invalid={!!error} aria-describedby={error ? 'login-err' : undefined} />
        </Field>
        <Field label="Mot de passe" htmlFor="mdp">
          <input id="mdp" className="field" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required aria-invalid={!!error} />
        </Field>
        <ErrorLine id="login-err" text={error} />
        <Button type="submit" variant="primary" loading={loading} className="mt-1 h-11 w-full">
          Se connecter
        </Button>
      </form>
    </AuthShell>
  );
}

export function ChangePassword() {
  const { changePassword, logout } = useStore();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const { error, loading, onSubmit } = useSubmit(async () => {
    if (next.length < 8) throw new Error('8 caractères minimum');
    if (next !== again) throw new Error('Les mots de passe ne correspondent pas');
    await changePassword(cur, next);
  });
  return (
    <AuthShell title="Nouveau mot de passe" hint="Remplacez le mot de passe temporaire par le vôtre.">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Mot de passe actuel" htmlFor="actuel">
          <input id="actuel" className="field" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoFocus autoComplete="current-password" required />
        </Field>
        <Field label="Nouveau mot de passe" htmlFor="nouveau" hint="8 caractères minimum.">
          <input id="nouveau" className="field" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required />
        </Field>
        <Field label="Confirmation" htmlFor="confirmation">
          <input id="confirmation" className="field" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
        </Field>
        <ErrorLine id="pw-err" text={error} />
        <Button type="submit" variant="primary" loading={loading} className="mt-1 h-11 w-full">
          Enregistrer le mot de passe
        </Button>
        <Button onClick={logout} className="w-full border-0 bg-transparent text-fg-2">
          Se déconnecter
        </Button>
      </form>
    </AuthShell>
  );
}
