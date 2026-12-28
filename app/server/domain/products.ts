// Product rules and quotes (AC-PRD-01..03).
import { isBug, isSabotage } from '../flags.ts';
import { formatMoney, PRODUCT_LABELS } from '../../shared/format.ts';

export type Product = 'current_account' | 'savings_account' | 'credit_card';
export const PRODUCTS: Product[] = ['current_account', 'savings_account', 'credit_card'];

export const CATALOG = [
  { id: 'current_account', name: PRODUCT_LABELS.current_account, description: 'Účet pro každodenní platby bez poplatků. V CZK nebo EUR.' },
  { id: 'savings_account', name: PRODUCT_LABELS.savings_account, description: 'Úrok 4,0 % p. a. do 250 000 Kč, nad tuto částku 2,0 % p. a.' },
  { id: 'credit_card', name: PRODUCT_LABELS.credit_card, description: 'Limit 10 000–200 000 Kč. Limit nad 50 000 Kč schvaluje manažer.' },
];

const TIER = 250_000;

export function savingsInterest(amount: number): number {
  if (isSabotage('P13')) return 0;
  if (isBug('B11')) return Math.round(amount * 0.04);
  const base = Math.min(amount, TIER) * 0.04;
  const above = Math.max(amount - TIER, 0) * 0.02;
  return Math.round(base + above) + (isSabotage('P11') ? 1 : 0);
}

export function requiresApproval(product: string, params: Record<string, any>): boolean {
  if (product !== 'credit_card') return false;
  return Number(params.limit) > (isBug('B12') ? 60_000 : 50_000);
}

const isInt = (v: unknown) => typeof v === 'number' ? Number.isInteger(v) : /^\d+$/.test(String(v ?? '').replace(/\s/g, ''));
const toInt = (v: unknown) => Number(String(v ?? '').replace(/\s/g, ''));

export function validateParams(product: string, raw: Record<string, any>) {
  const fields: Record<string, string> = {};
  let params: Record<string, any> = {};

  if (product === 'current_account') {
    const currency = raw.currency === 'EUR' ? 'EUR' : raw.currency === 'CZK' ? 'CZK' : null;
    if (!currency) fields.currency = 'Vyberte měnu.';
    params = { currency: currency ?? 'CZK', debitCard: raw.debitCard === true || raw.debitCard === 'true' };
  } else if (product === 'savings_account') {
    if (raw.deposit === undefined || raw.deposit === '' || !isInt(raw.deposit)) fields.deposit = 'Zadejte vklad v celých korunách.';
    else if (toInt(raw.deposit) > 1_000_000) fields.deposit = 'Počáteční vklad může být nejvýš 1 000 000 Kč.';
    params = { deposit: toInt(raw.deposit) };
  } else if (product === 'credit_card') {
    const limit = toInt(raw.limit);
    const income = toInt(raw.income);
    if (raw.limit === undefined || raw.limit === '' || !isInt(raw.limit)) fields.limit = 'Zadejte limit.';
    else if (limit < 10_000 || limit > 200_000) fields.limit = 'Limit musí být mezi 10 000 a 200 000 Kč.';
    else if (limit % 5_000 !== 0) fields.limit = 'Limit musí být v násobcích 5 000 Kč.';
    if (raw.income === undefined || raw.income === '' || !isInt(raw.income) || income <= 0) fields.income = 'Zadejte čistý měsíční příjem.';
    if (!fields.limit && !fields.income && limit > income * 3) fields.limit = 'Limit může být nejvýš trojnásobek příjmu.';
    params = { limit, income };
  } else {
    fields.product = 'Vyberte produkt.';
  }
  return { fields, params };
}

export function quoteLines(product: string, params: Record<string, any>): { label: string; value: string }[] {
  const lines = [{ label: 'Produkt', value: PRODUCT_LABELS[product] ?? product }];
  if (product === 'current_account') {
    const currency = params.currency as 'CZK' | 'EUR';
    lines.push({ label: 'Měna účtu', value: currency });
    lines.push({ label: 'Debetní karta', value: params.debitCard ? 'Ano' : 'Ne' });
    lines.push({ label: 'Měsíční poplatek', value: formatMoney(0, isBug('B13') ? 'CZK' : currency) });
  } else if (product === 'savings_account') {
    lines.push({ label: 'Počáteční vklad', value: formatMoney(params.deposit) });
    lines.push({ label: 'Úroková sazba', value: '4,0 % p. a. do 250 000 Kč, nad 2,0 % p. a.' });
    lines.push({ label: 'Očekávaný roční úrok', value: formatMoney(savingsInterest(params.deposit)) });
  } else if (product === 'credit_card') {
    lines.push({ label: 'Úvěrový limit', value: formatMoney(params.limit) });
    lines.push({ label: 'Čistý měsíční příjem', value: formatMoney(params.income) });
  }
  return lines;
}
