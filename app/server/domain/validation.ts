// Client validation (AC-CLI-10..17). Server is the only place that validates.
import { isBug, isSabotage } from '../flags.ts';
import { ageOn, parseRc } from './rc.ts';

export const MSG = {
  required: 'Toto pole je povinné.',
  rc: 'Neplatné rodné číslo.',
  rcNine: 'Podporujeme jen desetimístná rodná čísla.',
  adult: 'Klient musí být starší 18 let.',
  rcDuplicate: 'Klient s tímto rodným číslem už existuje.',
  email: 'Neplatný e-mail.',
  phone: 'Neplatné telefonní číslo.',
  psc: 'Neplatné PSČ.',
};

export type ClientInput = {
  firstName?: string; lastName?: string; rc?: string; email?: string;
  phone?: string; street?: string; city?: string; psc?: string;
};

export type CleanClient = Required<ClientInput>;

const FIELDS: (keyof ClientInput)[] = ['firstName', 'lastName', 'rc', 'email', 'phone', 'street', 'city', 'psc'];

export function normalizePhone(value: string): string {
  const digits = value.replace(/\s/g, '');
  return digits.startsWith('+420') ? digits : `+420${digits}`;
}

export function validateClient(input: ClientInput, opts: { skipRc?: boolean } = {}) {
  const fields: Record<string, string> = {};
  const v = Object.fromEntries(FIELDS.map((f) => [f, String(input[f] ?? '').trim()])) as CleanClient;

  for (const f of FIELDS) {
    if (opts.skipRc && f === 'rc') continue;
    if (!v[f] && !isSabotage('P06')) fields[f] = MSG.required;
  }

  if (!opts.skipRc && v.rc && !fields.rc && !isSabotage('P07')) {
    const parsed = parseRc(v.rc, { checksum: !isBug('B06') });
    if (!parsed.ok) fields.rc = parsed.reason === 'nine-digit' ? MSG.rcNine : MSG.rc;
    else if (ageOn(parsed.birthDate, new Date()) < 18) fields.rc = MSG.adult;
  }

  if (v.email && !fields.email && !isSabotage('P05') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) {
    fields.email = MSG.email;
  }

  if (v.phone && !fields.phone) {
    const compact = v.phone.replace(/\s/g, '');
    const pattern = isBug('B07') ? /^(\+420)?\d{8,9}$/ : /^(\+420)?\d{9}$/;
    if (!pattern.test(compact)) fields.phone = MSG.phone;
  }

  if (v.psc && !fields.psc) {
    const pattern = isBug('B08') ? /^[0-9A-Za-z]{3} ?[0-9A-Za-z]{2}$/ : /^\d{3} ?\d{2}$/;
    if (!pattern.test(v.psc)) fields.psc = MSG.psc;
  }

  return { fields, value: v };
}
