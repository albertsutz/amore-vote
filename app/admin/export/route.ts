import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { getVoters } from '@/lib/election';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const voters = await getVoters();
  const body = voters.length ? `${voters.map((v) => v.name).join('\n')}\n` : '';

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': 'attachment; filename="names.txt"',
      'Cache-Control': 'no-store',
    },
  });
}
