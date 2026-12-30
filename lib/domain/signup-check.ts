/** Seconds a person takes at least; a form sent faster was not filled in by one. */
export const MIN_SECONDS = 2;

/**
 * Whether a sign-up came from a person using the page. `trap` is a field
 * people never see; `started` is the time the form appeared, which only the
 * page's own script fills in, so a form without it was sent by something
 * that ran no scripts.
 */
export function signupCheck(input: { trap: unknown; started: unknown; now: number }): 'ok' | 'bot' | 'no-script' {
  if (input.trap) return 'bot';
  const started = Number(input.started);
  if (!started) return 'no-script';
  return input.now - started < MIN_SECONDS * 1000 ? 'bot' : 'ok';
}
