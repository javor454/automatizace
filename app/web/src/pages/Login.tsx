import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api, ApiError, type Me } from '../api';
import { useAuth } from '../context';
import { Field } from '../components/ui';
import { Logo } from '../components/Layout';

const TEST_ACCOUNTS = [
  { login: 'poradce', role: 'Poradce', branch: 'Praha', note: '' },
  { login: 'poradce.brno', role: 'Poradce', branch: 'Brno', note: '' },
  { login: 'manazer', role: 'Manažer', branch: 'Praha', note: '' },
  { login: 'manazer.brno', role: 'Manažer', branch: 'Brno', note: '' },
  { login: 'admin', role: 'Admin', branch: '—', note: '' },
  { login: 'blokovany', role: 'Poradce', branch: 'Praha', note: 'nesmí se přihlásit' },
];

export function LoginPage() {
  const { me, setMe } = useAuth();
  const navigate = useNavigate();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (me) return <Navigate to="/prehled" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const f: Record<string, string> = {};
    if (!login.trim()) f.login = 'Vyplňte uživatelské jméno.';
    if (!password) f.password = 'Vyplňte heslo.';
    setFields(f);
    if (Object.keys(f).length) return;
    setBusy(true);
    try {
      const res = await api<Me>('/api/auth/login', { body: { login, password } });
      setMe(res);
      navigate('/prehled');
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setFields(err.fields);
      else setError(err instanceof ApiError ? err.message : 'Přihlášení se nezdařilo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand"><Logo /></div>
        <h1>Přihlášení</h1>
        <form onSubmit={submit} noValidate>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <Field id="login" label="Uživatelské jméno" value={login} onChange={setLogin} error={fields.login} />
          <Field id="password" label="Heslo" type="password" value={password} onChange={setPassword} error={fields.password} />
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>Přihlásit se</button>
        </form>
      </div>
      <aside className="test-accounts" aria-labelledby="test-accounts-title">
        <h2 id="test-accounts-title">Testovací účty</h2>
        <p>Heslo pro všechny účty: <code>Barkleys123!</code></p>
        <table>
          <thead>
            <tr><th>Login</th><th>Role</th><th>Pobočka</th><th>Poznámka</th></tr>
          </thead>
          <tbody>
            {TEST_ACCOUNTS.map((a) => (
              <tr key={a.login}><td><code>{a.login}</code></td><td>{a.role}</td><td>{a.branch}</td><td>{a.note}</td></tr>
            ))}
          </tbody>
        </table>
      </aside>
    </div>
  );
}
