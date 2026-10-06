/**
 * Nepali mobile numbers: 10 digits starting with 97/98 (NTC, Ncell, SmartCell).
 * Accepts "98XXXXXXXX", "+97798XXXXXXXX", "97798XXXXXXXX", with spaces/dashes.
 * Returns E.164 ("+97798XXXXXXXX") or null.
 */
export function normalizeNepalPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, '');
  const match = /^(?:\+?977)?(9[78]\d{8})$/.exec(digits);
  return match?.[1] ? `+977${match[1]}` : null;
}

/** "+9779812345678" -> "+97798****5678" — use in logs so phone numbers don't leak. */
export function maskPhone(e164: string): string {
  return e164.length >= 8 ? `${e164.slice(0, 6)}****${e164.slice(-4)}` : '****';
}
