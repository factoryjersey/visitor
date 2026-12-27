'use server';

import { redirect } from 'next/navigation';
import { recordSignIn, resolveAccount } from '@/lib/auth/accounts';
import { getSupabaseServer } from '@/lib/auth/supabase-server';
import { takeUpListings } from '@/lib/check-listing';

const EXPIRED = '/check-your-listing/open/used?expired=1';

/** Signs in with the emailed link's one-time token, and opens the listing. Only then is the address proved, and the listing theirs. */
export async function openListing(form: FormData) {
  const token = String(form.get('token') ?? '');
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) redirect(EXPIRED);
  const supabase = await getSupabaseServer();
  const { data, error } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: token });
  if (error || !data.user?.email) redirect(EXPIRED);
  const taken = await takeUpListings(data.user.email);
  const signedIn = taken ? await resolveAccount(data.user) : null;
  if (!taken || !signedIn || signedIn.id !== taken.user.id) {
    await supabase.auth.signOut();
    redirect('/list');
  }
  await recordSignIn(signedIn);
  redirect(taken.path);
}
