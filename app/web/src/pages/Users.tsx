import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError, type User } from '../api';
import { useAuth, useToast } from '../context';
import { Field, LoadError, Spinner, useLoad } from '../components/ui';
import { BRANCH_LABELS, ROLE_LABELS } from '../../../shared/format';

export function UsersPage() {
  const { me } = useAuth();
  const toast = useToast();
  const { data, error, loading, reload } = useLoad(() => api<{ items: User[] }>('/api/users'), []);

  const toggle = async (u: User) => {
    const action = u.status === 'active' ? 'block' : 'unblock';
    try {
      await api(`/api/users/${u.id}/${action}`, { method: 'POST' });
      toast(action === 'block' ? `Uživatel ${u.login} byl zablokován.` : `Uživatel ${u.login} byl odblokován.`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Akce se nezdařila.', 'error');
    }
    reload();
  };

  return (
    <section>
      <div className="page-header">
        <h1>Uživatelé</h1>
        <div className="actions">
          <Link to="/uzivatele/opravneni" className="btn btn-secondary">Matice oprávnění</Link>
          <Link to="/uzivatele/novy" className="btn btn-primary">Nový uživatel</Link>
        </div>
      </div>
      {loading && <Spinner />}
      {error ? <LoadError error={error} /> : null}
      {data && (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Jméno</th><th scope="col">Login</th><th scope="col">Role</th>
              <th scope="col">Pobočka</th><th scope="col">Stav</th><th scope="col">Akce</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u.id}>
                <td>{u.firstName} {u.lastName}</td>
                <td>{u.login}</td>
                <td>{ROLE_LABELS[u.role]}</td>
                <td>{u.branch ? BRANCH_LABELS[u.branch] : '—'}</td>
                <td>{u.status === 'active' ? 'Aktivní' : 'Zablokovaný'}</td>
                <td className="row-actions">
                  <Link to={`/uzivatele/${u.id}`} className="btn btn-secondary">Upravit</Link>
                  {u.id !== me?.user.id && (
                    <button className="btn btn-secondary" onClick={() => toggle(u)}>{u.status === 'active' ? 'Zablokovat' : 'Odblokovat'}</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function UserFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const toast = useToast();
  const [v, setV] = useState({ firstName: '', lastName: '', login: '', role: 'advisor', branch: 'praha' });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(!editing);
  const [loadError, setLoadError] = useState<unknown>(null);

  useEffect(() => {
    if (!editing) return;
    api<{ user: User }>(`/api/users/${id}`)
      .then(({ user }) => setV({ firstName: user.firstName, lastName: user.lastName, login: user.login, role: user.role, branch: user.branch ?? 'praha' }))
      .catch(setLoadError)
      .finally(() => setLoaded(true));
  }, [id, editing]);

  if (!loaded) return <Spinner />;
  if (loadError) return <LoadError error={loadError} />;
  const set = (k: keyof typeof v) => (val: string) => setV((s) => ({ ...s, [k]: val }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { ...v, branch: v.role === 'admin' ? null : v.branch };
    try {
      const res = editing
        ? await api<{ message: string }>(`/api/users/${id}`, { method: 'PUT', body })
        : await api<{ message: string }>('/api/users', { body });
      toast(res.message);
      navigate('/uzivatele');
    } catch (err) {
      if (err instanceof ApiError) setFields(err.fields);
    }
  };

  return (
    <section>
      <h1>{editing ? `Upravit uživatele ${v.login}` : 'Nový uživatel'}</h1>
      <form className="form-grid" onSubmit={submit} noValidate>
        <Field id="user-firstName" label="Jméno" value={v.firstName} onChange={set('firstName')} error={fields.firstName} disabled={editing} />
        <Field id="user-lastName" label="Příjmení" value={v.lastName} onChange={set('lastName')} error={fields.lastName} disabled={editing} />
        <Field id="user-login" label="Login" value={v.login} onChange={set('login')} error={fields.login} disabled={editing} hint="Malá písmena, číslice a tečka" />
        <div className={`field ${fields.role ? 'field-invalid' : ''}`}>
          <label htmlFor="user-role">Role</label>
          <select id="user-role" value={v.role} onChange={(e) => set('role')(e.target.value)}>
            <option value="advisor">Poradce</option>
            <option value="manager">Manažer</option>
            <option value="admin">Admin</option>
          </select>
          {fields.role && <p className="field-error">{fields.role}</p>}
        </div>
        {v.role !== 'admin' && (
          <div className={`field ${fields.branch ? 'field-invalid' : ''}`}>
            <label htmlFor="user-branch">Pobočka</label>
            <select id="user-branch" value={v.branch} onChange={(e) => set('branch')(e.target.value)}>
              <option value="praha">Praha</option>
              <option value="brno">Brno</option>
            </select>
            {fields.branch && <p className="field-error">{fields.branch}</p>}
          </div>
        )}
        <div className="form-actions form-span">
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/uzivatele')}>Zrušit</button>
          <button type="submit" className="btn btn-primary">Uložit</button>
        </div>
      </form>
    </section>
  );
}

const MATRIX: [string, boolean, boolean, boolean][] = [
  ['Klienti – zobrazení', true, true, false],
  ['Klienti – zakládání a úpravy', true, true, false],
  ['Objednávky – zobrazení', true, true, false],
  ['Objednávky – zakládání', true, true, false],
  ['Schvalování objednávek', false, true, false],
  ['Správa uživatelů', false, false, true],
];

export function PermissionMatrixPage() {
  return (
    <section>
      <h1>Matice oprávnění</h1>
      <p>Klienti a objednávky jsou vždy omezené na pobočku uživatele. Nikdo nesmí schválit vlastní objednávku.</p>
      <table className="table matrix">
        <thead>
          <tr><th scope="col">Oprávnění</th><th scope="col">Poradce</th><th scope="col">Manažer</th><th scope="col">Admin</th></tr>
        </thead>
        <tbody>
          {MATRIX.map(([name, ...cells]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {cells.map((ok, i) => <td key={i} aria-label={ok ? 'ano' : 'ne'}>{ok ? '✓' : '—'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
