import { cookies } from 'next/headers';
import { query } from './db';

export const VOTER_COOKIE = 'amore_voter';
export const VOTER_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export interface VoterSession {
  voterId: number;
  token: string;
  name: string;
}

export function voterCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: VOTER_COOKIE_MAX_AGE,
  };
}

export async function getVoterBySessionToken(
  token: string
): Promise<{ id: number; name: string } | null> {
  const rows = await query<{ id: number; name: string }>(
    'SELECT id, name FROM voters WHERE session_token = $1',
    [token]
  );
  return rows[0] ?? null;
}

export async function getVoterSession(): Promise<VoterSession | null> {
  const store = await cookies();
  const token = store.get(VOTER_COOKIE)?.value;
  if (!token) return null;
  const voter = await getVoterBySessionToken(token);
  if (!voter) return null;
  return { voterId: voter.id, token, name: voter.name };
}

export async function clearVoterSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(VOTER_COOKIE);
}
