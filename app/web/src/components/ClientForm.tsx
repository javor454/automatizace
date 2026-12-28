import { useState, type FormEvent } from 'react';
import { Field } from './ui';

export type ClientValues = {
  firstName: string; lastName: string; rc: string; email: string;
  phone: string; street: string; city: string; psc: string;
};

export const EMPTY_CLIENT: ClientValues = {
  firstName: '', lastName: '', rc: '', email: '', phone: '', street: '', city: '', psc: '',
};

const LABELS: [keyof ClientValues, string, Partial<{ type: string; inputMode: 'numeric' | 'email' | 'tel'; hint: string }>][] = [
  ['firstName', 'Jméno', {}],
  ['lastName', 'Příjmení', {}],
  ['rc', 'Rodné číslo', { inputMode: 'numeric', hint: 'Ve tvaru RRMMDD/XXXX' }],
  ['email', 'E-mail', { inputMode: 'email' }],
  ['phone', 'Telefon', { inputMode: 'tel', hint: 'Např. +420 777 123 456' }],
  ['street', 'Ulice a č. p.', {}],
  ['city', 'Město', {}],
  ['psc', 'PSČ', { inputMode: 'numeric' }],
];

export function ClientForm(props: {
  initial: ClientValues;
  fields: Record<string, string>;
  formError?: string;
  busy?: boolean;
  rcDisabled?: boolean;
  submitLabel?: string;
  onSubmit: (values: ClientValues) => void;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<ClientValues>(props.initial);
  const set = (k: keyof ClientValues) => (v: string) => setValues((s) => ({ ...s, [k]: v }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    props.onSubmit(values);
  };
  return (
    <form className="form-grid" onSubmit={submit} noValidate>
      {props.formError && <p className="alert alert-error form-span" role="alert">{props.formError}</p>}
      {LABELS.map(([key, label, extra]) => (
        <Field
          key={key}
          id={`client-${key}`}
          label={label}
          value={values[key]}
          onChange={set(key)}
          error={props.fields[key]}
          disabled={key === 'rc' && props.rcDisabled}
          {...extra}
        />
      ))}
      <div className="form-actions form-span">
        {props.onCancel && <button type="button" className="btn btn-secondary" onClick={props.onCancel}>Zrušit</button>}
        <button type="submit" className="btn btn-primary" disabled={props.busy}>{props.submitLabel ?? 'Uložit'}</button>
      </div>
    </form>
  );
}
