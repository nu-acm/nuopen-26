import { expect, it } from 'vite-plus/test';
import { sessionIsAdmin } from '@/lib/admin.server';
import { ensureCheckinAccess, sessionCanCheckin } from '@/lib/checkin-access.server';
import { authRequest, bindings, signIn } from './support';

it('allows admins and configured staff, handling comma and whitespace separators', () => {
  expect(sessionCanCheckin(null)).toBe(false);
  expect(sessionCanCheckin({ user: {} })).toBe(false);
  expect(sessionCanCheckin({ user: { email: 'checkin@example.test' } })).toBe(false);
  expect(sessionCanCheckin({ user: { email: 'admin@example.test' } })).toBe(true);

  bindings.CHECKIN_EMAILS = ' CHECKIN@example.test, second@example.test\nthird@example.test ';
  for (const email of [' CHECKIN@example.test ', 'second@example.test', 'third@example.test']) {
    const session = { user: { email } };
    expect(sessionCanCheckin(session)).toBe(true);
    expect(sessionIsAdmin(session)).toBe(false);
  }
  expect(sessionCanCheckin({ user: { email: 'outsider@example.test' } })).toBe(false);
});

it('checks the current allowlist on every request with a signed-in session', async () => {
  bindings.CHECKIN_EMAILS = 'checkin@example.test';
  const requestFor = async (email: string) =>
    authRequest('get-session', undefined, (await signIn(email)).cookie);
  const staff = await requestFor('checkin@example.test');
  const admin = await requestFor('admin@example.test');
  const outsider = await requestFor('outsider@example.test');

  expect((await ensureCheckinAccess(staff)).user.email).toBe('checkin@example.test');
  expect((await ensureCheckinAccess(admin)).user.email).toBe('admin@example.test');
  await expect(ensureCheckinAccess(outsider)).rejects.toThrow('Forbidden');
  await expect(ensureCheckinAccess(authRequest('get-session'))).rejects.toThrow('Forbidden');

  bindings.CHECKIN_EMAILS = '';
  await expect(ensureCheckinAccess(staff)).rejects.toThrow('Forbidden');
  expect((await ensureCheckinAccess(admin)).user.email).toBe('admin@example.test');
});
