// Family invite codes: 6 chars, no look-alikes (no 0 O 1 I L).
export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateCode(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return s;
}

/** Trim, upper-case, drop spaces and dashes. */
export function normaliseCode(input) {
  return String(input || '').toUpperCase().replace(/[\s-]/g, '');
}

export function isValidCode(code) {
  return code.length === 6 && [...code].every((c) => ALPHABET.includes(c));
}
