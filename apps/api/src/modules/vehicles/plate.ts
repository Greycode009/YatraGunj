/**
 * Number plates are typed many ways: "lu 05-001 pa 1234", "LU-05-001-PA-1234",
 * or in Devanagari "लु ०५-००१ प १२३४". We normalize to ONE form so the same
 * plate can't be registered twice with different spacing.
 *
 *   "lu 05 001 pa 1234"  -> "LU-05-001-PA-1234"
 *   "लु ०५-००१ प १२३४"   -> "लु-05-001-प-1234"   (digits become 0-9, letters kept)
 */
const DEVANAGARI_DIGITS = '०१२३४५६७८९';

export function normalizePlate(input: string): string | null {
  const withAsciiDigits = [...input.trim()]
    .map((ch) => {
      const index = DEVANAGARI_DIGITS.indexOf(ch);
      return index >= 0 ? String(index) : ch;
    })
    .join('')
    .toUpperCase();

  // Any run of spaces, dots, dashes or slashes becomes a single "-"
  const normalized = withAsciiDigits.replace(/[\s.\-/]+/g, '-').replace(/^-|-$/g, '');

  // Letters (Latin or Devanagari), digits and dashes only; must contain a digit.
  const valid = /^[A-Z0-9ऀ-ॿ-]{4,30}$/.test(normalized) && /\d/.test(normalized);
  return valid ? normalized : null;
}
