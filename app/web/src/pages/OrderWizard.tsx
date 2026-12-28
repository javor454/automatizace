import { Fragment, useEffect, useState, type FormEvent } from 'react';
import { formatMoney } from '../../../shared/format';
import { useNavigate, useSearchParams } from 'react-router';
import { api, ApiError } from '../api';
import { useAuth, useToast } from '../context';
import { Field, Spinner } from '../components/ui';
import type { ClientDto } from './Clients';

type Line = { label: string; value: string };
type Quote = { lines: Line[]; requiresApproval: boolean };
type Order = { id: number; number: string; status: string; clientId: number; product: string; params: Record<string, any> };
type Product = 'current_account' | 'savings_account' | 'credit_card';

const STEPS = ['Klient', 'Produkt', 'Souhrn', 'Podpis'];

const PRODUCTS: { id: Product; name: string; description: string }[] = [
  { id: 'current_account', name: 'Běžný účet', description: 'Účet pro každodenní platby bez poplatků. V CZK nebo EUR.' },
  { id: 'savings_account', name: 'Spořicí účet', description: 'Úrok 4,0 % p. a. do 250 000 Kč, nad tuto částku 2,0 % p. a.' },
  { id: 'credit_card', name: 'Kreditní karta', description: 'Limit 10 000–200 000 Kč. Limit nad 50 000 Kč schvaluje manažer.' },
];

export function OrderWizardPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { signUrl } = useAuth();

  const [step, setStep] = useState(1);
  const [booting, setBooting] = useState(true);
  const [client, setClient] = useState<ClientDto | null>(null);
  const [product, setProduct] = useState<Product | ''>('');
  const [values, setValues] = useState<Record<string, string>>({ currency: 'CZK', debitCard: 'false', deposit: '', limit: '', income: '' });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [terms, setTerms] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [signatureId, setSignatureId] = useState('');
  const [busy, setBusy] = useState(false);

  // Prefill from ?klient=ID or continue an existing order ?objednavka=ID.
  useEffect(() => {
    const clientId = params.get('klient');
    const orderId = params.get('objednavka');
    (async () => {
      try {
        if (orderId) {
          const { order: o } = await api<{ order: Order }>(`/api/orders/${orderId}`);
          const { client: c } = await api<{ client: ClientDto }>(`/api/clients/${o.clientId}`);
          setOrder(o);
          setClient(c);
          setProduct(o.product as Product);
          setValues((v) => ({ ...v, ...Object.fromEntries(Object.entries(o.params).map(([k, val]) => [k, String(val)])) }));
          setStep(o.status === 'awaiting_signature' ? 4 : 2);
        } else if (clientId) {
          const { client: c } = await api<{ client: ClientDto }>(`/api/clients/${clientId}`);
          setClient(c);
        }
      } catch {
        // Unknown or forbidden prefill — start empty.
      } finally {
        setBooting(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const productParams = () => {
    if (product === 'current_account') return { currency: values.currency, debitCard: values.debitCard === 'true' };
    if (product === 'savings_account') return { deposit: values.deposit };
    if (product === 'credit_card') return { limit: values.limit, income: values.income };
    return {};
  };

  const showErrors = (e: unknown) => {
    if (e instanceof ApiError && Object.keys(e.fields).length) {
      setFields(e.fields);
      setFormError('');
    } else {
      setFormError(e instanceof ApiError ? e.message : 'Něco se pokazilo.');
    }
  };

  const nextFromClient = async () => {
    if (!client) { setFormError('Vyberte klienta.'); return; }
    try {
      const res = await api<{ eligible: boolean; reason?: string }>(`/api/clients/${client.id}/eligibility`);
      if (!res.eligible) { setFormError(res.reason ?? 'Klienta nelze vybrat.'); return; }
      setFormError('');
      setStep(2);
    } catch {
      // Stay on the step; the server did not confirm eligibility.
    }
  };

  const nextFromProduct = async () => {
    if (!product) { setFields({ product: 'Vyberte produkt.' }); return; }
    setBusy(true);
    try {
      const q = await api<Quote>('/api/orders/quote', { body: { clientId: client!.id, product, params: productParams() } });
      setQuote(q);
      setFields({});
      setFormError('');
      setStep(3);
    } catch (e) {
      showErrors(e);
    } finally {
      setBusy(false);
    }
  };

  const persist = async (draft: boolean): Promise<Order> => {
    const body = { clientId: client!.id, product, params: productParams(), draft };
    if (order) return (await api<{ order: Order }>(`/api/orders/${order.id}`, { method: 'PUT', body })).order;
    return (await api<{ order: Order }>('/api/orders', { body })).order;
  };

  const saveDraft = async () => {
    if (!product) { setFields({ product: 'Vyberte produkt.' }); return; }
    setBusy(true);
    try {
      const saved = await persist(true);
      toast(`Koncept ${saved.number} byl uložen.`);
      navigate(`/objednavky/${saved.id}`);
    } catch (e) {
      showErrors(e);
    } finally {
      setBusy(false);
    }
  };

  const nextFromSummary = async () => {
    if (!terms) { setFields({ termsAccepted: 'Bez souhlasu s obchodními podmínkami nelze pokračovat.' }); return; }
    setBusy(true);
    try {
      const saved = await persist(false);
      setOrder(saved);
      const submitted = await api<{ order: Order }>(`/api/orders/${saved.id}/submit`, { body: { termsAccepted: true } });
      setOrder(submitted.order);
      setFields({});
      setStep(4);
    } catch (e) {
      showErrors(e);
    } finally {
      setBusy(false);
    }
  };

  // Signature tablet reports back through postMessage; accept it only from the Sign origin.
  useEffect(() => {
    if (step !== 4 || !order) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== signUrl) return;
      if (e.data?.type === 'signed' && Number(e.data.orderId) === order.id) setSignatureId(String(e.data.signatureId));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [step, order, signUrl]);

  const finish = async () => {
    if (!order) return;
    setBusy(true);
    try {
      const res = await api<{ order: Order }>(`/api/orders/${order.id}/sign`, { body: { signatureId } });
      toast(res.order.status === 'pending_approval'
        ? `Objednávka ${res.order.number} byla odeslána ke schválení.`
        : `Objednávka ${res.order.number} byla dokončena.`);
      navigate(`/objednavky/${res.order.id}`);
    } catch (e) {
      showErrors(e);
    } finally {
      setBusy(false);
    }
  };

  if (booting) return <Spinner />;
  const setValue = (k: string) => (v: string) => setValues((s) => ({ ...s, [k]: v }));

  return (
    <section>
      <h1>Nová objednávka</h1>
      <ol className="stepper" aria-label="Kroky objednávky">
        {STEPS.map((s, i) => (
          <li key={s} className={i + 1 === step ? 'step-current' : i + 1 < step ? 'step-done' : ''} aria-current={i + 1 === step ? 'step' : undefined}>
            <span className="step-number">{i + 1}</span> {s}
          </li>
        ))}
      </ol>
      {formError && <p className="alert alert-error" role="alert">{formError}</p>}

      {step === 1 && <ClientStep client={client} onSelect={(c) => { setClient(c); setFormError(''); }} onNext={nextFromClient} />}

      {step === 2 && (
        <div className="wizard-step">
          <h2>Produkt</h2>
          <fieldset className="products">
            <legend>Vyberte produkt</legend>
            {PRODUCTS.map((p) => (
              <label key={p.id} className={`product-card ${product === p.id ? 'product-selected' : ''}`}>
                <input type="radio" name="product" value={p.id} checked={product === p.id} onChange={() => { setProduct(p.id); setFields({}); }} />
                <span className="product-name">{p.name}</span>
                <span className="product-desc">{p.description}</span>
              </label>
            ))}
            {fields.product && <p className="field-error">{fields.product}</p>}
          </fieldset>

          {product === 'current_account' && (
            <div className="form-grid">
              <div className="field">
                <label htmlFor="currency">Měna</label>
                <select id="currency" value={values.currency} onChange={(e) => setValue('currency')(e.target.value)}>
                  <option value="CZK">CZK</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <div className="field field-checkbox">
                <input id="debitCard" type="checkbox" checked={values.debitCard === 'true'} onChange={(e) => setValue('debitCard')(String(e.target.checked))} />
                <label htmlFor="debitCard">Debetní karta</label>
              </div>
            </div>
          )}
          {product === 'savings_account' && <SavingsParams deposit={values.deposit} onChange={setValue('deposit')} error={fields.deposit} />}
          {product === 'credit_card' && (
            <div className="form-grid">
              <Field id="limit" label="Úvěrový limit (Kč)" inputMode="numeric" value={values.limit} onChange={setValue('limit')} error={fields.limit} hint="10 000–200 000 Kč po 5 000 Kč" />
              <Field id="income" label="Čistý měsíční příjem (Kč)" inputMode="numeric" value={values.income} onChange={setValue('income')} error={fields.income} />
            </div>
          )}
          <div className="form-actions">
            <button className="btn btn-secondary" onClick={() => setStep(1)}>Zpět</button>
            <button className="btn btn-secondary" onClick={saveDraft} disabled={busy}>Uložit jako koncept</button>
            <button className="btn btn-primary" onClick={nextFromProduct} disabled={busy}>Pokračovat</button>
          </div>
        </div>
      )}

      {step === 3 && quote && client && (
        <div className="wizard-step">
          <h2>Souhrn objednávky</h2>
          <dl className="details">
            <dt>Klient</dt><dd>{client.firstName} {client.lastName}</dd>
            <dt>Rodné číslo</dt><dd>{client.rc}</dd>
            {quote.lines.map((l) => (<Fragment key={l.label}><dt>{l.label}</dt><dd>{l.value}</dd></Fragment>))}
          </dl>
          <p className={quote.requiresApproval ? 'notice notice-warning' : 'notice'}>
            {quote.requiresApproval ? 'Objednávka bude vyžadovat schválení manažerem.' : 'Objednávka nevyžaduje schválení.'}
          </p>
          <div className={`field field-checkbox ${fields.termsAccepted ? 'field-invalid' : ''}`}>
            <input id="terms" type="checkbox" checked={terms} onChange={(e) => { setTerms(e.target.checked); setFields({}); }} />
            <label htmlFor="terms">Klient souhlasí s obchodními podmínkami</label>
          </div>
          {fields.termsAccepted && <p className="field-error">{fields.termsAccepted}</p>}
          <div className="form-actions">
            <button className="btn btn-secondary" onClick={() => setStep(2)}>Zpět</button>
            <button className="btn btn-secondary" onClick={saveDraft} disabled={busy}>Uložit jako koncept</button>
            <button className="btn btn-primary" onClick={nextFromSummary} disabled={busy}>Pokračovat</button>
          </div>
        </div>
      )}

      {step === 4 && order && (
        <div className="wizard-step">
          <h2>Podpis</h2>
          <p>Objednávka <strong>{order.number}</strong>. Klient se podepíše na tabletu.</p>
          <iframe title="Podpisový tablet" className="sign-frame" src={`${signUrl}/?orderId=${order.id}`} />
          {signatureId && (
            <div className="signed">
              <p className="alert alert-success" role="alert">Dokument byl podepsán.</p>
              <button className="btn btn-primary" onClick={finish} disabled={busy}>Dokončit objednávku</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ClientStep({ client, onSelect, onNext }: { client: ClientDto | null; onSelect: (c: ClientDto) => void; onNext: () => void }) {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<ClientDto[] | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api<{ items: ClientDto[] }>(`/api/clients?q=${encodeURIComponent(term)}&pageSize=20`);
      setResults(res.items);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wizard-step">
      <h2>Klient</h2>
      {client && <p className="notice">Vybraný klient: <strong>{client.firstName} {client.lastName}</strong> ({client.rc})</p>}
      <form className="search" role="search" onSubmit={search}>
        <label htmlFor="wizard-client-search">Hledat klienta</label>
        <input id="wizard-client-search" type="search" value={term} onChange={(e) => setTerm(e.target.value)} />
        <button className="btn btn-secondary" type="submit">Hledat</button>
      </form>
      {loading && <Spinner />}
      {results && !loading && (results.length === 0 ? <p className="empty">Žádný klient neodpovídá hledání.</p> : (
        <table className="table">
          <thead><tr><th scope="col">Klient</th><th scope="col">Rodné číslo</th><th scope="col">Stav</th><th scope="col"><span className="sr-only">Akce</span></th></tr></thead>
          <tbody>
            {results.map((c) => (
              <tr key={c.id}>
                <td>{c.firstName} {c.lastName}</td>
                <td>{c.rc}</td>
                <td>{c.status === 'active' ? 'Aktivní' : 'Neaktivní'}</td>
                <td>
                  <button className="btn btn-secondary" disabled={c.status !== 'active'} onClick={() => onSelect(c)}>Vybrat</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      <div className="form-actions">
        <button className="btn btn-primary" onClick={onNext}>Pokračovat</button>
      </div>
    </div>
  );
}

function SavingsParams({ deposit, onChange, error }: { deposit: string; onChange: (v: string) => void; error?: string }) {
  const [interest, setInterest] = useState<string>('');
  useEffect(() => {
    const amount = deposit.replace(/\s/g, '');
    if (!/^\d+$/.test(amount)) { setInterest(''); return; }
    const t = setTimeout(async () => {
      try {
        const res = await api<{ interest: number }>('/api/products/savings/interest', { body: { amount: Number(amount) } });
        setInterest(formatMoney(res.interest));
      } catch {
        setInterest('');
      }
    }, 300);
    return () => clearTimeout(t);
  }, [deposit]);

  return (
    <div className="form-grid">
      <Field id="deposit" label="Počáteční vklad (Kč)" inputMode="numeric" value={deposit} onChange={onChange} error={error} hint="0–1 000 000 Kč" />
      <div className="calc" aria-live="polite">
        <span className="calc-label" id="interest-label">Očekávaný roční úrok</span>
        <span className="calc-value" aria-labelledby="interest-label">{interest || '—'}</span>
      </div>
    </div>
  );
}
