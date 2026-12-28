// Czech formatting shared by server (PDF, quotes) and web UI.
// Money uses U+00A0 as thousands separator and before the currency on purpose (AC-TEST-08).
const NBSP = ' ';

export function formatNumber(value: number): string {
  const sign = value < 0 ? '-' : '';
  const digits = Math.abs(Math.round(value)).toString();
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function formatMoney(value: number, currency: 'CZK' | 'EUR' = 'CZK'): string {
  return `${formatNumber(value)}${NBSP}${currency === 'CZK' ? 'Kč' : 'EUR'}`;
}

export function formatDate(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
}

export function formatDateTime(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDate(d)} ${hh}:${mm}`;
}

export const ROLE_LABELS: Record<string, string> = {
  advisor: 'Poradce',
  manager: 'Manažer',
  admin: 'Admin',
};

export const BRANCH_LABELS: Record<string, string> = {
  praha: 'Praha',
  brno: 'Brno',
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  draft: 'Koncept',
  awaiting_signature: 'Čeká na podpis',
  pending_approval: 'Ke schválení',
  completed: 'Dokončeno',
  rejected: 'Zamítnuto',
  cancelled: 'Zrušeno',
};

export const PRODUCT_LABELS: Record<string, string> = {
  current_account: 'Běžný účet',
  savings_account: 'Spořicí účet',
  credit_card: 'Kreditní karta',
};
