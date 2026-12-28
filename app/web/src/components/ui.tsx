import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../api';
import { ORDER_STATUS_LABELS } from '../../../shared/format';

export function Spinner() {
  return <div className="spinner" role="progressbar" aria-label="Načítání" />;
}

export function AccessDenied() {
  return (
    <section className="page-message">
      <h1>Přístup odepřen</h1>
      <p>Na tuto stránku nemáte oprávnění.</p>
      <Link to="/prehled">Zpět na přehled</Link>
    </section>
  );
}

export function NotFound() {
  return (
    <section className="page-message">
      <h1>Stránka nenalezena</h1>
      <p>Hledaný záznam neexistuje.</p>
      <Link to="/prehled">Zpět na přehled</Link>
    </section>
  );
}

export function LoadError({ error }: { error: unknown }) {
  if (error instanceof ApiError && error.status === 403) return <AccessDenied />;
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  return <p role="alert" className="alert alert-error">Data se nepodařilo načíst.</p>;
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge status-${status}`} data-testid="order-status">
      {ORDER_STATUS_LABELS[status] ?? status}
    </span>
  );
}

type FieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  disabled?: boolean;
  inputMode?: 'numeric' | 'text' | 'email' | 'tel';
  hint?: string;
};

export function Field({ id, label, value, onChange, error, type = 'text', disabled, inputMode, hint }: FieldProps) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${error ? 'field-invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        disabled={disabled}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

export function ConfirmDialog(props: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); props.onCancel(); }}>
      <h2 id="dialog-title">{props.title}</h2>
      {props.children}
      <div className="dialog-actions">
        <button className="btn btn-secondary" type="button" onClick={props.onCancel}>{props.cancelLabel ?? 'Ne'}</button>
        <button className="btn btn-primary" type="button" onClick={props.onConfirm}>{props.confirmLabel}</button>
      </div>
    </dialog>
  );
}

export function Tabs({ tabs, active, onChange }: { tabs: { key: string; label: string }[]; active: string; onChange: (k: string) => void }) {
  return (
    <div role="tablist" className="tabs">
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          id={`tab-${t.key}`}
          aria-selected={active === t.key}
          aria-controls={`panel-${t.key}`}
          className={active === t.key ? 'tab tab-active' : 'tab'}
          onClick={() => onChange(t.key)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

// Loads data on mount and whenever deps change; exposes reload for after-mutation refresh.
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    loader()
      .then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((e) => { if (alive) setError(e); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, setData, error, loading, reload: () => setTick((t) => t + 1) };
}
