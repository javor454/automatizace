import { Link, useSearchParams } from 'react-router';
import { api } from '../api';
import { useAuth } from '../context';
import { LoadError, Spinner, StatusBadge, useLoad } from '../components/ui';
import { formatDate, ORDER_STATUS_LABELS } from '../../../shared/format';

export type OrderRow = {
  id: number; number: string; clientId: number; clientName: string; product: string; productName: string;
  status: string; createdByName: string; createdById: number; createdAt: string;
};

export function OrdersPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = params.get('stav') ?? '';
  const { data, error, loading } = useLoad(
    () => api<{ items: OrderRow[] }>(`/api/orders${status ? `?status=${status}` : ''}`),
    [status],
  );

  return (
    <section>
      <div className="page-header">
        <h1>Objednávky</h1>
        {can('orders.write') && <Link to="/objednavky/nova" className="btn btn-primary">Nová objednávka</Link>}
      </div>
      <div className="filters">
        <label htmlFor="status-filter">Stav</label>
        <select id="status-filter" value={status} onChange={(e) => setParams(e.target.value ? { stav: e.target.value } : {})}>
          <option value="">Všechny stavy</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {loading && <Spinner />}
      {error ? <LoadError error={error} /> : null}
      {data && !loading && (data.items.length === 0 ? <p className="empty">Žádné objednávky.</p> : (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Číslo</th><th scope="col">Klient</th><th scope="col">Produkt</th>
              <th scope="col">Stav</th><th scope="col">Vytvořil</th><th scope="col">Datum</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((o) => (
              <tr key={o.id}>
                <td><Link to={`/objednavky/${o.id}`}>{o.number}</Link></td>
                <td>{o.clientName}</td>
                <td>{o.productName}</td>
                <td><StatusBadge status={o.status} /></td>
                <td>{o.createdByName}</td>
                <td>{formatDate(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </section>
  );
}
