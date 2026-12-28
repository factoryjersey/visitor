import { describe, expect, it, vi } from 'vitest';
import { SPACE_PRICES, entryWith, pounds } from '@/lib/domain/space-prices';
import { checkListingEmail } from '@/lib/email/templates';

vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_APP_URL: 'https://guide.je' } }));

describe('checking a listing', () => {
  it('names what the link opens', () => {
    const link = 'https://guide.je/check-your-listing/open/abc';
    expect(checkListingEmail({ names: ['The Mill'], link }).subject).toBe('Check your listing: The Mill');
    expect(checkListingEmail({ names: ['The Mill', 'Tour A', 'Tour B'], link }).subject).toBe('Check your listing: The Mill and 2 other listings');
    expect(checkListingEmail({ names: [], link }).text).toContain(`Check my listing: ${link}`);
  });

  it('prices each entry by the year of adverts that brings it', () => {
    expect(pounds(SPACE_PRICES.quarter!.year)).toBe('£1,106');
    expect(pounds(SPACE_PRICES.quarter!.season)).toBe('£276.50');
    expect(pounds(SPACE_PRICES['three-quarters']!.year)).toBe('£4,550');
    expect(pounds(SPACE_PRICES.full!.season)).toBe('£1,676.50');
    expect(entryWith('dps')).toBe('full-page');
    expect(entryWith('banner')).toBeNull();
  });
});
