import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api';
import { useAuth } from '../context';
import { LoadError, Spinner, useLoad } from '../components/ui';
import { formatPhone } from '../../../shared/format';

export type ClientDto = {
  id: number; firstName: string; lastName: string; rc: string; email: string; phone: string;
  street: string; city: string; psc: string; branch: string; status: string;
  birthDate: string | null; age: number | null;
};

type ListResponse = { items: ClientDto[]; total: number; page: number; pageSize: number };

export function ClientsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? 1);
  const [term, setTerm] = useState(q);
  const { data, error, loading } = useLoad(
    () => api<ListResponse>(`/api/clients?q=${encodeURIComponent(q)}&page=${page}`),
    [q, page],
  );

  const search = (e: FormEvent) => {
    e.preventDefault();
    setParams(term ? { q: term } : {});
  };
  const goTo = (p: number) => setParams({ ...(q ? { q } : {}), page: String(p) });

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const from = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <section>
      <div className="page-header">
        <h1>Klienti</h1>
        {can('clients.write') && <Link to="/klienti/novy" className="btn btn-primary btn-new-client">Nový klient</Link>}
      </div>
      <form className="search" role="search" onSubmit={search}>
        <label htmlFor="client-search">Hledat klienta</label>
        <input id="client-search" type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Jméno, příjmení nebo rodné číslo" />
        <button className="btn btn-secondary" type="submit">Hledat</button>
      </form>
      {loading && <Spinner />}
      {error ? <LoadError error={error} /> : null}
      {data && !loading && (
        data.items.length === 0 ? (
          <p className="empty">Žádný klient neodpovídá hledání.</p>
        ) : (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Příjmení</th><th scope="col">Jméno</th><th scope="col">Rodné číslo</th>
                  <th scope="col">E-mail</th><th scope="col">Telefon</th><th scope="col">Stav</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id} data-testid="client-row">
                    <td><Link to={`/klienti/${c.id}`}>{c.lastName}</Link></td>
                    <td>{c.firstName}</td>
                    <td>{c.rc}</td>
                    <td>{c.email}</td>
                    <td>{formatPhone(c.phone)}</td>
                    <td>{c.status === 'active' ? 'Aktivní' : 'Neaktivní'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <nav className="pagination" aria-label="Stránkování">
              <span className="pagination-info">Zobrazeno {from}–{to} z {data.total}</span>
              <button className="btn btn-secondary" disabled={page <= 1} onClick={() => goTo(page - 1)}>Předchozí</button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  className={p === page ? 'btn btn-page btn-page-active' : 'btn btn-page'}
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={`Stránka ${p}`}
                  onClick={() => goTo(p)}
                >
                  {p}
                </button>
              ))}
              <button className="btn btn-secondary" disabled={page >= pages} onClick={() => goTo(page + 1)}>Další</button>
            </nav>
          </>
        )
      )}
    </section>
  );
}
