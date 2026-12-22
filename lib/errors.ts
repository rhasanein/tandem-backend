const MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'That email already has an account. Try signing in.',
  'auth/invalid-email': "That email doesn't look right.",
  'auth/missing-email': 'Enter your email first.',
  'auth/missing-password': 'Enter your password.',
  'auth/weak-password': 'Use at least 6 characters for your password.',
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
  'auth/network-request-failed': "Can't connect. Check your internet and try again.",
  'functions/internal': 'Something went wrong. Please try again.',
  'functions/unavailable': "Can't connect. Check your internet and try again.",
  'storage/unauthorized': "That photo couldn't be uploaded. Use an image under 10 MB.",
};

/** Turns any error into something we can show on screen. */
export function errorMessage(err: unknown): string {
  const { code = '', message = '' } = (err ?? {}) as { code?: string; message?: string };
  if (MESSAGES[code]) return MESSAGES[code];
  // Our own functions already send messages written for people.
  if (code.startsWith('functions/') && message) return message;
  return 'Something went wrong. Please try again.';
}
