import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { claimVoter } from '@/lib/election';
import {
  VOTER_COOKIE,
  getVoterBySessionToken,
  voterCookieOptions,
} from '@/lib/voter-session';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ voterId: string }> }
) {
  const { voterId: raw } = await params;
  const voterId = Number(raw);
  if (!Number.isInteger(voterId) || voterId <= 0) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  const existingToken = request.cookies.get(VOTER_COOKIE)?.value;
  if (existingToken) {
    const existing = await getVoterBySessionToken(existingToken);
    if (existing) {
      if (existing.id === voterId) {
        return NextResponse.redirect(new URL(`/vote/${voterId}`, request.url));
      }
      return NextResponse.redirect(new URL('/?already=1', request.url));
    }
  }

  const token = crypto.randomBytes(32).toString('hex');
  const result = await claimVoter(voterId, token);
  if (result === 'taken') {
    return NextResponse.redirect(new URL('/?taken=1', request.url));
  }
  if (result === 'missing') {
    return NextResponse.redirect(new URL('/?missing=1', request.url));
  }

  const response = NextResponse.redirect(new URL(`/vote/${voterId}`, request.url));
  response.cookies.set(VOTER_COOKIE, token, voterCookieOptions());
  return response;
}
