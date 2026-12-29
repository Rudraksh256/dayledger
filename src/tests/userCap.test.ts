import { describe, it, expect } from 'vitest';
import {
  canAddAllowedEmail,
  canRegisterUser,
  INVITE_ONLY_MESSAGE,
  isWithinRestoreWindow,
  MAX_USERS,
} from '../lib/userCap';

describe('30-user invite-only cap', () => {
  const thirtyEmails = Array.from({ length: MAX_USERS }, (_, i) => `student${i + 1}@college.edu`);

  it('allows adding emails up to 30 and rejects the 31st', () => {
    expect(canAddAllowedEmail(thirtyEmails.slice(0, 29), 'student30@college.edu').allowed).toBe(true);
    const thirtyFirst = canAddAllowedEmail(thirtyEmails, 'student31@college.edu');
    expect(thirtyFirst.allowed).toBe(false);
    expect(thirtyFirst.message).toContain('30');
  });

  it('prevents duplicate emails regardless of case/whitespace', () => {
    const dup = canAddAllowedEmail(['Alice@College.edu'], '  alice@college.edu  ');
    expect(dup.allowed).toBe(false);
  });

  it('rejects uninvited email with exact invite-only message', () => {
    const res = canRegisterUser(['alice@college.edu'], 1, 'stranger@college.edu');
    expect(res.allowed).toBe(false);
    expect(res.message).toBe(INVITE_ONLY_MESSAGE);
    expect(res.message).toBe('This app is invite-only. Ask the admin for access.');
  });

  it('rejects a 31st user even if somehow on the allowlist', () => {
    const res = canRegisterUser([...thirtyEmails, 'student31@college.edu'], 30, 'student31@college.edu');
    expect(res.allowed).toBe(false);
    expect(res.message).toBe('This app is invite-only. Ask the admin for access.');
  });

  it('allows an invited user when under 30 registered users', () => {
    const res = canRegisterUser(['Alice@College.edu'], 29, 'alice@college.edu');
    expect(res.allowed).toBe(true);
  });
});

describe('Soft delete 30-day restore window', () => {
  const now = Date.parse('2026-12-29T12:00:00Z');

  it('allows restoring within 30 days', () => {
    expect(isWithinRestoreWindow('2026-12-01T12:00:00Z', now)).toBe(true);
    expect(isWithinRestoreWindow('2026-11-29T12:00:00Z', now)).toBe(true);
  });

  it('blocks restoring after 30 days', () => {
    expect(isWithinRestoreWindow('2026-11-28T11:59:59Z', now)).toBe(false);
  });
});
