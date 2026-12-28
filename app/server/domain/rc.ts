// Czech birth number (rodné číslo) parsing. Only 10-digit numbers are supported (AC-CLI-11).

export type RcParseResult =
  | { ok: true; normalized: string; birthDate: Date; female: boolean }
  | { ok: false; reason: 'format' | 'nine-digit' | 'date' | 'checksum' };

export function normalizeRc(input: string): string {
  return input.replace(/\s|\//g, '');
}

export function parseRc(input: string, opts: { checksum?: boolean } = {}): RcParseResult {
  const raw = input.trim();
  if (/^\d{6}\/?\d{3}$/.test(raw)) return { ok: false, reason: 'nine-digit' };
  if (!/^\d{6}\/?\d{4}$/.test(raw)) return { ok: false, reason: 'format' };
  const normalized = normalizeRc(raw);

  const yy = Number(normalized.slice(0, 2));
  let mm = Number(normalized.slice(2, 4));
  const dd = Number(normalized.slice(4, 6));
  const female = mm > 50;
  if (female) mm -= 50;
  if (mm < 1 || mm > 12) return { ok: false, reason: 'date' };

  const year = yy >= 54 ? 1900 + yy : 2000 + yy;
  const birthDate = new Date(year, mm - 1, dd);
  if (birthDate.getFullYear() !== year || birthDate.getMonth() !== mm - 1 || birthDate.getDate() !== dd) {
    return { ok: false, reason: 'date' };
  }

  if (opts.checksum !== false && !hasValidChecksum(normalized)) return { ok: false, reason: 'checksum' };
  return { ok: true, normalized, birthDate, female };
}

export function hasValidChecksum(normalized: string): boolean {
  const n = BigInt(normalized);
  if (n % 11n === 0n) return true;
  // Historic exception: remainder 10 of the first nine digits gives check digit 0.
  const first9 = BigInt(normalized.slice(0, 9));
  return first9 % 11n === 10n && normalized.endsWith('0');
}

export function ageOn(birthDate: Date, today: Date): number {
  let age = today.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function formatRc(normalized: string): string {
  return `${normalized.slice(0, 6)}/${normalized.slice(6)}`;
}
