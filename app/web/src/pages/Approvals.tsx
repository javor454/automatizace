import { useState } from 'react';
import { Link } from 'react-router';
import { api, ApiError } from '../api';
import { useToast } from '../context';
import { ConfirmDialog, LoadError, Spinner, useLoad } from '../components/ui';
import type { OrderRow } from './Orders';

type Pending = OrderRow & { lines: { label: string; value: string }[]; canApprove: boolean };

export function ApprovalsPage() {
  const toast = useToast();
  const [rejecting, setRejecting] = useState<Pending | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const { data, error, loading, reload } = useLoad(() => api<{ items: Pending[] }>('/api/approvals'), []);

  const approve = async (o: Pending) => {
    try {
      const res = await api<{ message: string }>(`/api/orders/${o.id}/approve`, { method: 'POST' });
      toast(res.message);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Schválení se nezdařilo.', 'error');
    }
    reload();
  };

  const reject = async () => {
    if (!rejecting) return;
    try {
      const res = await api<{ message: string }>(`/api/orders/${rejecting.id}/reject`, { body: { reason } });
      toast(res.message);
      setRejecting(null);
      setReason('');
      setReasonError('');
      reload();
    } catch (e) {
      if (e instanceof ApiError) setReasonError(e.fields.reason ?? e.message);
    }
  };

  const details = (o: Pending) => o.lines.filter((l) => l.label !== 'Produkt').map((l) => `${l.label}: ${l.value}`).join(', ');

  return (
    <section>
      <h1>Ke schválení</h1>
      {loading && <Spinner />}
      {error ? <LoadError error={error} /> : null}
      {data && !loading && (data.items.length === 0 ? <p className="empty">Žádné objednávky nečekají na schválení.</p> : (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Číslo</th><th scope="col">Klient</th><th scope="col">Produkt</th>
              <th scope="col">Parametry</th><th scope="col">Vytvořil</th><th scope="col">Akce</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((o) => (
              <tr key={o.id}>
                <td><Link to={`/objednavky/${o.id}`}>{o.number}</Link></td>
                <td>{o.clientName}</td>
                <td>{o.productName}</td>
                <td>{details(o)}</td>
                <td>{o.createdByName}</td>
                <td className="row-actions">
                  {o.canApprove ? (
                    <>
                      <button className="btn btn-primary" onClick={() => approve(o)}>Schválit</button>
                      <button className="btn btn-secondary" onClick={() => { setRejecting(o); setReason(''); setReasonError(''); }}>Zamítnout</button>
                    </>
                  ) : (
                    <span className="muted">Vlastní objednávku nelze schválit.</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      <ConfirmDialog
        open={!!rejecting}
        title={`Zamítnout objednávku ${rejecting?.number ?? ''}`}
        confirmLabel="Zamítnout objednávku"
        cancelLabel="Zrušit"
        onConfirm={reject}
        onCancel={() => setRejecting(null)}
      >
        <div className={`field ${reasonError ? 'field-invalid' : ''}`}>
          <label htmlFor="reject-reason">Důvod zamítnutí</label>
          <textarea id="reject-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          {reasonError && <p className="field-error" role="alert">{reasonError}</p>}
        </div>
      </ConfirmDialog>
    </section>
  );
}
