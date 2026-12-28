import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api, ApiError } from '../api';
import { useToast } from '../context';
import { ClientForm, EMPTY_CLIENT, type ClientValues } from '../components/ClientForm';

export function ClientNewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (values: ClientValues) => {
    setBusy(true);
    setFormError('');
    try {
      const res = await api<{ client: { id: number }; message: string }>('/api/clients', { body: values });
      toast(res.message);
      navigate(`/klienti/${res.client.id}`);
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fields).length) {
        setFields(e.fields);
        setFormError('Formulář obsahuje chyby.');
      } else {
        setFields({});
        setFormError(e instanceof ApiError ? e.message : 'Klienta se nepodařilo uložit.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h1>Nový klient</h1>
      <ClientForm initial={EMPTY_CLIENT} fields={fields} formError={formError} busy={busy} onSubmit={submit} onCancel={() => navigate('/klienti')} />
    </section>
  );
}
