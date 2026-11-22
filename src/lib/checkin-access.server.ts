import { env } from 'cloudflare:workers';
import { sessionIsAdmin } from '@/lib/admin.server';
import { getSession } from '@/lib/auth.server';

type EmailSession = Parameters<typeof sessionIsAdmin>[0];

export function sessionIsCheckinStaff(session: EmailSession): boolean {
  const email = session?.user.email?.trim().toLowerCase();
  const allowlist = (env as unknown as { CHECKIN_EMAILS?: string }).CHECKIN_EMAILS;
  return !!email && !!allowlist?.split(/[,\s]+/).some((entry) => entry.toLowerCase() === email);
}

export function sessionCanCheckin(session: EmailSession): boolean {
  return sessionIsAdmin(session) || sessionIsCheckinStaff(session);
}

export async function ensureCheckinAccess(request: Request) {
  const session = await getSession(request);
  if (!session || !sessionCanCheckin(session)) throw new Error('Forbidden');
  return session;
}
