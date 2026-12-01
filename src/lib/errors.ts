export interface AppError {
  code: string;
  message: string;
}

const messages: Record<string, string> = {
  'auth/invalid-email': 'That email address is not valid.',
  'auth/user-not-found': 'No account found with that email.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/email-already-in-use': 'An account with that email already exists.',
  'auth/weak-password': 'Choose a password with at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/network-request-failed': 'No internet connection. Check your network and try again.',
  'auth/requires-recent-login': 'Please log in again before doing that.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/invalid-action-code': 'This reset link is no longer valid. Request a new one.',
  'auth/expired-action-code': 'This reset link has expired. Request a new one.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled.',
  'firestore/permission-denied': 'You do not have permission to do that.',
  'firestore/unavailable': 'Network error. Check your connection and try again.',
  'firestore/deadline-exceeded': 'The request took too long. Please try again.',
  'firestore/already-exists': 'That already exists.',
  'firestore/not-found': 'That item no longer exists.',
};

export function getErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const { code } = error as { code?: unknown };
    return typeof code === 'string' ? code : null;
  }
  return null;
}

export function describeError(error: unknown): string {
  const code = getErrorCode(error);
  if (code && messages[code]) {
    return messages[code];
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error as { message?: unknown };
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
  }
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  return 'Something went wrong. Please try again.';
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export const MIN_PASSWORD_LENGTH = 8;

export function isStrongPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}
