import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError } from '../api';
import { useAuth, useToast } from '../context';
import { ConfirmDialog, LoadError, Spinner, StatusBadge, Tabs, useLoad } from '../components/ui';
import { ClientForm, type ClientValues } from '../components/ClientForm';
import { BRANCH_LABELS, formatDate, formatDateTime, formatPhone, formatPsc } from '../../../shared/format';
import type { ClientDto } from './Clients';

type OrderRow = { id: number; number: string; productName: string; status: string; createdAt: string };
type DocRow = { id: number; filename: string; createdAt: string };
type Note = { id: number; text: string; createdAt: string; authorName: string; canDelete: boolean };

export function ClientDetailPage() {
  const { id } = useParams();
  const { can, features } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('udaje');
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const { data, setData, error, loading } = useLoad(() => api<{ client: ClientDto }>(`/api/clients/${id}`), [id]);

  if (loading && !data) return <Spinner />;
  if (error) return <LoadError error={error} />;
  if (!data) return null;
  const c = data.client;

  const save = async (values: ClientValues) => {
    setBusy(true);
    try {
      // The UI renders whatever the server returns after saving.
      const res = await api<{ client: ClientDto; message: string }>(`/api/clients/${c.id}`, { method: 'PUT', body: values });
      setData({ client: res.client });
      setFields({});
      setEditing(false);
      toast(res.message);
    } catch (e) {
      if (e instanceof ApiError) setFields(e.fields);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async () => {
    const action = c.status === 'active' ? 'deactivate' : 'activate';
    const res = await api<{ client: ClientDto }>(`/api/clients/${c.id}/${action}`, { method: 'POST' });
    setData({ client: res.client });
    toast(action === 'activate' ? 'Klient byl aktivován.' : 'Klient byl deaktivován.');
  };

  const tabs = [
    { key: 'udaje', label: 'Údaje' },
    { key: 'objednavky', label: 'Objednávky' },
    { key: 'dokumenty', label: 'Dokumenty' },
    ...(features.notes ? [{ key: 'poznamky', label: 'Poznámky' }] : []),
  ];

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>{c.firstName} {c.lastName}</h1>
          <span className={`badge ${c.status === 'active' ? 'badge-active' : 'badge-inactive'}`}>
            {c.status === 'active' ? 'Aktivní' : 'Neaktivní'}
          </span>
        </div>
        {can('clients.write') && (
          <div className="actions">
            <button className="btn btn-secondary" onClick={() => { setTab('udaje'); setEditing(true); }}>Upravit</button>
            {c.status === 'active' ? (
              <Link to={`/objednavky/nova?klient=${c.id}`} className="btn btn-primary">Nová objednávka</Link>
            ) : (
              <button className="btn btn-primary" disabled title="Neaktivní klient nemůže dostat novou objednávku.">Nová objednávka</button>
            )}
            <button className="btn btn-secondary" onClick={toggleActive}>{c.status === 'active' ? 'Deaktivovat' : 'Aktivovat'}</button>
          </div>
        )}
      </div>

      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tab-panel">
        {tab === 'udaje' && (editing ? (
          <ClientForm
            initial={{ firstName: c.firstName, lastName: c.lastName, rc: c.rc, email: c.email, phone: formatPhone(c.phone), street: c.street, city: c.city, psc: formatPsc(c.psc) }}
            fields={fields}
            busy={busy}
            rcDisabled
            onSubmit={save}
            onCancel={() => { setEditing(false); setFields({}); }}
          />
        ) : (
          <dl className="details">
            <dt>Jméno</dt><dd>{c.firstName}</dd>
            <dt>Příjmení</dt><dd>{c.lastName}</dd>
            <dt>Rodné číslo</dt><dd>{c.rc}</dd>
            <dt>Datum narození</dt><dd>{c.birthDate ? formatDate(c.birthDate) : '—'}</dd>
            <dt>Věk</dt><dd>{c.age ?? '—'}</dd>
            <dt>E-mail</dt><dd>{c.email}</dd>
            <dt>Telefon</dt><dd>{formatPhone(c.phone)}</dd>
            <dt>Adresa</dt><dd>{c.street}, {formatPsc(c.psc)} {c.city}</dd>
            <dt>Pobočka</dt><dd>{BRANCH_LABELS[c.branch] ?? c.branch}</dd>
          </dl>
        ))}
        {tab === 'objednavky' && <ClientOrders clientId={c.id} />}
        {tab === 'dokumenty' && <ClientDocuments clientId={c.id} />}
        {tab === 'poznamky' && <ClientNotes clientId={c.id} />}
      </div>
    </section>
  );
}

function ClientOrders({ clientId }: { clientId: number }) {
  const { data, error, loading } = useLoad(() => api<{ items: OrderRow[] }>(`/api/clients/${clientId}/orders`), [clientId]);
  if (loading) return <Spinner />;
  if (error) return <LoadError error={error} />;
  if (!data?.items.length) return <p className="empty">Klient zatím nemá žádné objednávky.</p>;
  return (
    <table className="table">
      <thead><tr><th scope="col">Číslo</th><th scope="col">Produkt</th><th scope="col">Stav</th><th scope="col">Datum</th></tr></thead>
      <tbody>
        {data.items.map((o) => (
          <tr key={o.id}>
            <td><Link to={`/objednavky/${o.id}`}>{o.number}</Link></td>
            <td>{o.productName}</td>
            <td><StatusBadge status={o.status} /></td>
            <td>{formatDate(o.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ClientDocuments({ clientId }: { clientId: number }) {
  const { data, error, loading } = useLoad(() => api<{ items: DocRow[] }>(`/api/clients/${clientId}/documents`), [clientId]);
  if (loading) return <Spinner />;
  if (error) return <LoadError error={error} />;
  if (!data?.items.length) return <p className="empty">Klient zatím nemá žádné dokumenty.</p>;
  return (
    <ul className="documents">
      {data.items.map((d) => (
        <li key={d.id}>
          <span className="doc-icon" aria-hidden="true">📄</span>
          <a href={`/api/documents/${d.id}`} download>{d.filename}</a>
          <span className="muted"> · {formatDate(d.createdAt)}</span>
        </li>
      ))}
    </ul>
  );
}

function ClientNotes({ clientId }: { clientId: number }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [toDelete, setToDelete] = useState<Note | null>(null);
  const { data, error, loading, reload } = useLoad(() => api<{ items: Note[] }>(`/api/clients/${clientId}/notes`), [clientId]);

  const add = async () => {
    try {
      const res = await api<{ message: string }>(`/api/clients/${clientId}/notes`, { body: { text } });
      setText('');
      setFieldError('');
      toast(res.message);
      reload();
    } catch (e) {
      if (e instanceof ApiError) setFieldError(e.fields.text ?? e.message);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    const res = await api<{ message: string }>(`/api/notes/${toDelete.id}`, { method: 'DELETE' });
    setToDelete(null);
    toast(res.message);
    reload();
  };

  return (
    <div className="notes">
      <div className={`field ${fieldError ? 'field-invalid' : ''}`}>
        <label htmlFor="note-text">Nová poznámka</label>
        <textarea id="note-text" rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-describedby="note-count" />
        <p id="note-count" className="field-hint">{text.length}/500</p>
        {fieldError && <p className="field-error">{fieldError}</p>}
      </div>
      <button className="btn btn-primary" onClick={add}>Přidat poznámku</button>
      {loading && <Spinner />}
      {error ? <LoadError error={error} /> : null}
      {data && (data.items.length === 0 ? <p className="empty">Zatím žádné poznámky.</p> : (
        <ul className="note-list" aria-label="Poznámky">
          {data.items.map((n) => (
            <li key={n.id} className="note">
              <div className="note-meta"><strong>{n.authorName}</strong> · {formatDateTime(n.createdAt)}</div>
              <p>{n.text}</p>
              {n.canDelete && <button className="btn btn-ghost" onClick={() => setToDelete(n)}>Smazat</button>}
            </li>
          ))}
        </ul>
      ))}
      <ConfirmDialog open={!!toDelete} title="Opravdu smazat poznámku?" confirmLabel="Ano, smazat" onConfirm={remove} onCancel={() => setToDelete(null)} />
    </div>
  );
}
