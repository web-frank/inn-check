export type RequisiteType = 'inn' | 'ogrn' | 'ogrnip' | 'kpp' | 'bik' | 'snils' | 'rs';
export type Reason = 'empty' | 'format' | 'checksum' | 'legacy_snils' | 'bik_required' | 'bik_invalid' | 'unsupported_type';
export type ValidationResult = { valid: true; normalized: string; reason: null } | { valid: false; normalized: string; reason: Reason };
const normalize = (value: unknown): string => typeof value === 'string' ? value.replace(/\s/g, '') : '';
const digits = (s: string, n: number) => new RegExp(`^\\d{${n}}$`).test(s) && /[1-9]/.test(s);
const weighted = (s: string, weights: readonly number[]) => weights.reduce((sum, weight, i) => sum + Number(s[i]) * weight, 0);
const checkInn = (s: string) => s.length === 10
  ? weighted(s, [2, 4, 10, 3, 5, 9, 4, 6, 8]) % 11 % 10 === Number(s[9])
  : weighted(s, [7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) % 11 % 10 === Number(s[10]) &&
    weighted(s, [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8]) % 11 % 10 === Number(s[11]);
function mod(s: string, divisor: number): number {
  let remainder = 0;
  for (const char of s) remainder = (remainder * 10 + Number(char)) % divisor;
  return remainder;
}
function reasonFor(s: string, type: RequisiteType, bik: unknown): Reason | null {
  switch (type) {
    case 'inn':
      if (!(digits(s, 10) || digits(s, 12))) return 'format';
      return checkInn(s) ? null : 'checksum';
    case 'ogrn':
    case 'ogrnip': {
      const n = type === 'ogrn' ? 13 : 15;
      if (!digits(s, n)) return 'format';
      return mod(s.slice(0, -1), n - 2) % 10 === Number(s[n - 1]) ? null : 'checksum';
    }
    case 'kpp': return /^\d{4}[0-9A-Z]{2}\d{3}$/.test(s) && /[1-9A-Z]/.test(s) ? null : 'format';
    case 'bik': return /^[012]\d{8}$/.test(s) && /[1-9]/.test(s.slice(1)) ? null : 'format';
    case 'snils': {
      if (!digits(s, 11)) return 'format';
      if (Number(s.slice(0, 9)) <= 1001998) return 'legacy_snils';
      const check = weighted(s, [9, 8, 7, 6, 5, 4, 3, 2, 1]) % 101;
      return (check === 100 ? 0 : check) === Number(s.slice(9)) ? null : 'checksum';
    }
    case 'rs': {
      if (!digits(s, 20)) return 'format';
      const bank = normalize(bik);
      if (!bank) return 'bik_required';
      if (reasonFor(bank, 'bik', undefined)) return 'bik_invalid';
      const combined = bank.slice(-3) + s;
      let sum = 0;
      for (let i = 0; i < combined.length; i++) sum += Number(combined[i]) * [7, 1, 3][i % 3];
      return sum % 10 === 0 ? null : 'checksum';
    }
    default: return 'unsupported_type';
  }
}

/** Validate strings without network access. Whitespace is removed; SNILS also accepts its standard hyphenated form. */
export function validate(value: unknown, type: RequisiteType, bik?: unknown): ValidationResult {
  let normalized = normalize(value);
  if (type === 'snils' && /^\d{3}-\d{3}-\d{3}-?\d{2}$/.test(normalized)) normalized = normalized.replace(/-/g, '');
  const reason = !normalized ? (typeof value === 'string' || value == null ? 'empty' : 'format') : reasonFor(normalized, type, bik);
  return reason ? { valid: false, normalized, reason } : { valid: true, normalized, reason: null };
}
export const isInn = (s: unknown): boolean => validate(s, 'inn').valid;
export const isOgrn = (s: unknown): boolean => validate(s, 'ogrn').valid;
export const isOgrnip = (s: unknown): boolean => validate(s, 'ogrnip').valid;
export const isKpp = (s: unknown): boolean => validate(s, 'kpp').valid;
export const isBik = (s: unknown): boolean => validate(s, 'bik').valid;
export const isSnils = (s: unknown): boolean => validate(s, 'snils').valid;
export const isRs = (account: unknown, bik: unknown): boolean => validate(account, 'rs', bik).valid;
