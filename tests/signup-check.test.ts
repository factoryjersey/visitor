import { describe, expect, it } from 'vitest';
import { signupCheck } from '@/lib/domain/signup-check';

const now = 1_798_000_000_000;

describe('who is signing up', () => {
  it('lets a person through', () => {
    expect(signupCheck({ trap: '', started: String(now - 5000), now })).toBe('ok');
  });
  it('catches a filled trap and a form sent too fast', () => {
    expect(signupCheck({ trap: 'http://x', started: String(now - 5000), now })).toBe('bot');
    expect(signupCheck({ trap: '', started: String(now - 500), now })).toBe('bot');
    expect(signupCheck({ trap: '', started: String(now - 2500), now, minSeconds: 3 })).toBe('bot');
  });
  it('notices a form whose scripts never ran', () => {
    expect(signupCheck({ trap: '', started: '', now })).toBe('no-script');
    expect(signupCheck({ trap: null, started: null, now })).toBe('no-script');
    expect(signupCheck({ trap: '', started: 'soon', now })).toBe('no-script');
  });
});
