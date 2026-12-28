import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ rows: [] as unknown[], asked: 0 }));
vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_APP_URL: 'https://guide.je' } }));
vi.mock('@/lib/db', () => ({ db: { select: () => ({ from: () => ({ where: async () => (state.asked++, state.rows) }) }) } }));

import { linkByToken, linkFor } from '@/lib/listing-links';

const token = 'a'.repeat(43);
const link = (expiresAt: Date) => ({ id: 'l', name: 'Mill', email: 'a@x.je', listings: [{ kind: 'venue', id: 'one' }], expiresAt });

describe('a business’s own link', () => {
  beforeEach(() => {
    state.rows = [link(new Date(Date.now() + 60_000))];
    state.asked = 0;
  });

  it('opens its own listings and no other', async () => {
    expect((await linkFor(token, 'one'))?.listing).toEqual({ kind: 'venue', id: 'one' });
    expect(await linkFor(token, 'two')).toBeNull();
  });

  it('closes when its time is up', async () => {
    state.rows = [link(new Date(Date.now() - 1))];
    expect(await linkByToken(token)).toBeNull();
  });

  it('never looks up what is not a token', async () => {
    expect(await linkByToken('short')).toBeNull();
    expect(await linkByToken(`${token}'`)).toBeNull();
    expect(state.asked).toBe(0);
  });
});
