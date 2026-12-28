'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth/session';
import { raiseProposal } from '@/lib/bookings';
import { db } from '@/lib/db';
import { spaceBookings } from '@/lib/db/schema';

/** Sends a booking to FactoryOS again: it raises one contract however often it is asked. */
export async function sendAgain(form: FormData) {
  await requireStaff();
  const id = String(form.get('id') ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const [b] = await db.select().from(spaceBookings).where(eq(spaceBookings.id, id));
  if (b) await raiseProposal(b);
  revalidatePath('/admin/bookings');
}
