import { Fragment, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api';
import { useAuth, useToast } from '../context';
import { ConfirmDialog, LoadError, Spinner, StatusBadge, useLoad } from '../components/ui';
import { formatDate, formatDateTime, ORDER_STATUS_LABELS } from '../../../shared/format';

type OrderDetail = {
  id: number; number: string; clientId: number; clientName: string; productName: string; status: string;
  lines: { label: string; value: string }[]; requiresApproval: boolean; createdByName: string; createdAt: string;
  history: { status: string; userName: string; at: string; note: string | null }[];
  rejectReason: string | null; documentId: number | null;
};

export function OrderDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const { data, setData, error, loading } = useLoad(() => api<{ order: OrderDetail }>(`/api/orders/${id}`), [id]);

  if (loading && !data) return <Spinner />;
  if (error) return <LoadError error={error} />;
  if (!data) return null;
  const o = data.order;
  const editable = can('orders.write');

  const cancel = async () => {
    const res = await api<{ order: OrderDetail }>(`/api/orders/${o.id}/cancel`, { method: 'POST' });
    setConfirmCancel(false);
    setData(res);
    toast(`Objednávka ${o.number} byla zrušena.`);
  };

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Objednávka {o.number}</h1>
          <StatusBadge status={o.status} />
        </div>
        {editable && (
          <div className="actions">
            {o.status === 'draft' && <button className="btn btn-primary" onClick={() => navigate(`/objednavky/nova?objednavka=${o.id}`)}>Pokračovat v objednávce</button>}
            {o.status === 'awaiting_signature' && <button className="btn btn-primary" onClick={() => navigate(`/objednavky/nova?objednavka=${o.id}`)}>Pokračovat k podpisu</button>}
            {['draft', 'awaiting_signature'].includes(o.status) && <button className="btn btn-secondary" onClick={() => setConfirmCancel(true)}>Zrušit objednávku</button>}
          </div>
        )}
      </div>

      <dl className="details">
        <dt>Klient</dt><dd><Link to={`/klienti/${o.clientId}`}>{o.clientName}</Link></dd>
        {o.lines.map((l) => (<Fragment key={l.label}><dt>{l.label}</dt><dd>{l.value}</dd></Fragment>))}
        <dt>Schválení manažerem</dt><dd>{o.requiresApproval ? 'Vyžaduje schválení' : 'Nevyžaduje'}</dd>
        <dt>Vytvořil</dt><dd>{o.createdByName}</dd>
        <dt>Vytvořeno</dt><dd>{formatDate(o.createdAt)}</dd>
        {o.rejectReason && (<><dt>Důvod zamítnutí</dt><dd>{o.rejectReason}</dd></>)}
        {o.documentId && (<><dt>Smlouva</dt><dd><a href={`/api/documents/${o.documentId}`} download>Stáhnout smlouvu</a></dd></>)}
      </dl>

      <h2>Historie</h2>
      <table className="table">
        <thead><tr><th scope="col">Stav</th><th scope="col">Kdo</th><th scope="col">Kdy</th><th scope="col">Poznámka</th></tr></thead>
        <tbody>
          {o.history.map((h, i) => (
            <tr key={i}>
              <td>{ORDER_STATUS_LABELS[h.status] ?? h.status}</td>
              <td>{h.userName}</td>
              <td>{formatDateTime(h.at)}</td>
              <td>{h.note ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ConfirmDialog
        open={confirmCancel}
        title={`Opravdu chcete zrušit objednávku ${o.number}?`}
        confirmLabel="Ano, zrušit"
        onConfirm={cancel}
        onCancel={() => setConfirmCancel(false)}
      />
    </section>
  );
}
