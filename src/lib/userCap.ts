export const MAX_USERS = 30;
export const INVITE_ONLY_MESSAGE = 'This app is invite-only. Ask the admin for access.';

export interface AllowlistCheckResult {
  allowed: boolean;
  message?: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function canAddAllowedEmail(currentEmails: string[], newEmail: string): AllowlistCheckResult {
  const normalized = normalizeEmail(newEmail);
  if (!normalized || !normalized.includes('@')) {
    return { allowed: false, message: 'Enter a valid email address.' };
  }
  const set = new Set(currentEmails.map(normalizeEmail));
  if (set.has(normalized)) {
    return { allowed: false, message: 'This email is already on the invite list.' };
  }
  if (set.size >= MAX_USERS) {
    return {
      allowed: false,
      message: `Maximum ${MAX_USERS} users reached. Remove an email before adding another.`,
    };
  }
  return { allowed: true };
}

export function canRegisterUser(
  allowedEmails: string[],
  existingUserCount: number,
  candidateEmail: string
): AllowlistCheckResult {
  const normalized = normalizeEmail(candidateEmail);
  const allowSet = new Set(allowedEmails.map(normalizeEmail));
  if (!allowSet.has(normalized) || existingUserCount >= MAX_USERS) {
    return { allowed: false, message: INVITE_ONLY_MESSAGE };
  }
  return { allowed: true };
}

export function isWithinRestoreWindow(deletedAtIso: string, nowMs = Date.now()): boolean {
  const deletedMs = Date.parse(deletedAtIso);
  if (!Number.isFinite(deletedMs)) return false;
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return nowMs - deletedMs <= thirtyDaysMs;
}
