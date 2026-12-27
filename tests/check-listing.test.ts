import { describe, expect, it, vi } from 'vitest';
import { SPACE_PRICES, pounds } from '@/lib/domain/space-prices';
import { checkListingEmail } from '@/lib/email/templates';

vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_APP_URL: 'https://guide.je' } }));

describe('checking a listing', () => {
  it('names what the link opens', () => {
    const link = 'https://guide.je/check-your-listing/open/abc';
    expect(checkListingEmail({ names: ['The Mill'], link }).subject).toBe('Check your listing: The Mill');
    expect(checkListingEmail({ names: ['The Mill', 'Tour A', 'Tour B'], link }).subject).toBe('Check your listing: The Mill and 2 other listings');
    expect(checkListingEmail({ names: [], link }).text).toContain(`Check my listing: ${link}`);
  });

  it('gives the 2027 prices as printed, 30% less a season over four', () => {
    expect(pounds(SPACE_PRICES.quarter!.once)).toBe('£395');
    expect(pounds(SPACE_PRICES.quarter!.overFour)).toBe('£276.50');
    expect(pounds(SPACE_PRICES['three-quarters']!.once)).toBe('£1,595');
    expect(pounds(SPACE_PRICES.full!.overFour)).toBe('£1,677');
  });
});
