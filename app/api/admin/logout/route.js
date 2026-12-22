import { NextResponse } from 'next/server';
import { clearAdminSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const response = NextResponse.json({ ok: true });
  return clearAdminSessionCookie(response, request);
}
