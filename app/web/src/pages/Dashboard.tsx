import { Link } from 'react-router';
import { api } from '../api';
import { useAuth } from '../context';
import { LoadError, Spinner, useLoad } from '../components/ui';
import { formatDate } from '../../../shared/format';

type Tile = { key: string; label: string; value: number; link: string };

export function DashboardPage() {
  const { can } = useAuth();
  const { data, error, loading } = useLoad(() => api<{ tiles: Tile[] }>('/api/dashboard'), []);

  return (
    <section>
      <h1>Přehled</h1>
      <p className="today">Dnes je {formatDate(new Date())}</p>
      {loading && <Spinner />}
      {error ? <LoadError error={error} /> : null}
      {data && (
        <div className="dashboard-tiles">
          {data.tiles.map((t) => (
            <Link key={t.key} to={t.link} className="tile" data-testid={`dashboard-tile-${t.key}`}>
              <span className="tile-value">{t.value}</span>
              <span className="tile-label">{t.label}</span>
            </Link>
          ))}
        </div>
      )}
      {can('clients.write') && (
        <div className="quick-actions">
          <h2>Rychlé akce</h2>
          <Link to="/klienti/novy" className="btn btn-primary btn-new-client">Nový klient</Link>
          <Link to="/objednavky/nova" className="btn btn-secondary">Nová objednávka</Link>
        </div>
      )}
    </section>
  );
}
