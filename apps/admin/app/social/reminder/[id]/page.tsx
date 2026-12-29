import { redirect } from 'next/navigation';
import { signInHref } from '@web/account/return-path';
import { resolvePostReminder } from '../../../../src/social-reminder-actions';
import { readStaff } from '../../../../src/staff';

export default async function ReminderLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const staff = await readStaff();
  if (staff === 'signed-out') redirect(signInHref(`/social/reminder/${encodeURIComponent(id)}`));
  if (staff === 'denied' || staff.role !== 'admin') redirect('/');
  const postId = await resolvePostReminder(id);
  redirect(postId ? `/social/${encodeURIComponent(postId)}` : '/social');
}
