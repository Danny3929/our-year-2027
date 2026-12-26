// Friendly messages only; the raw code goes to the console, never to the screen.
const MAP = {
  'auth/invalid-credential': "That email and password don't match.",
  'auth/wrong-password': "That email and password don't match.",
  'auth/user-not-found': "That email and password don't match.",
  'auth/invalid-email': 'That email address looks wrong.',
  'auth/email-already-in-use': "There's already an account with this email. Sign in instead?",
  'auth/weak-password': 'Use at least 8 characters.',
  'auth/network-request-failed': "No internet. Try again when you're online.",
  'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
  'oy/bad-format': 'Codes use 6 letters and numbers, like K7M2QX',
  'oy/no-code': "We couldn't find that code. Check it with whoever started the family.",
  'oy/full': 'This family already has 4 people.',
  'oy/offline': 'You need internet to join a family.',
  'oy/demo': 'Accounts are off in the demo. Everything stays on this device.',
  'permission-denied': "You can't change that.",
  unavailable: "No internet. Try again when you're online.",
};

export function friendly(e) {
  const code = e?.code || '';
  if (!MAP[code]) console.warn('error', code || e);
  return MAP[code] || 'Something went wrong. Try again.';
}
