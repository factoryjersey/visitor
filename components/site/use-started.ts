'use client';

import { useEffect, useState } from 'react';

/**
 * When a public form appeared, for `signupCheck`. Set in the browser, never
 * in the page's HTML: the bot of December 2026 read the page, ran none of
 * its scripts, and sent back whatever the form held.
 */
export function useStarted(): string {
  const [started, setStarted] = useState('');
  useEffect(() => setStarted(String(Date.now())), []);
  return started;
}
