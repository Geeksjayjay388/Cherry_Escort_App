/**
 * Pure Kenyan M-Pesa phone number normalization and validation helpers.
 * Safe for browser, mobile, and server runtimes.
 */

export function normalizeKenyanPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) {
    return digits;
  }
  if (digits.startsWith('0') && digits.length === 10) {
    return `254${digits.slice(1)}`;
  }
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return `254${digits}`;
  }
  return digits;
}

export function isValidKenyanPhone(phone: string): boolean {
  const normalized = normalizeKenyanPhoneNumber(phone);
  return /^254(7\d{8}|1\d{8})$/.test(normalized);
}
