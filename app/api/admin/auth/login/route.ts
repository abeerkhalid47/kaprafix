import { NextResponse } from 'next/server';
import { getDb, isMongoConfigured } from '@/lib/mongodb-client';
import { getAdminCookieOptions, signAdminSession, verifyPassword } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ error: 'MONGODB_URI is not configured.' }, { status: 500 });
    }

    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim().toLowerCase() || '';
    const password = body.password || '';

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const admin = await db.collection('admins').findOne({ email });
    if (!admin || !admin.passwordHash || !verifyPassword(password, String(admin.passwordHash))) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const token = signAdminSession({
      adminId: admin._id.toString(),
      email: String(admin.email),
      name: String(admin.name || 'Admin'),
    });

    const response = NextResponse.json({
      success: true,
      admin: {
        id: admin._id.toString(),
        name: String(admin.name || 'Admin'),
        email: String(admin.email),
      },
    });
    response.cookies.set({ ...getAdminCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error('[Admin Login POST]', error);
    return NextResponse.json({ error: 'Failed to log in.' }, { status: 500 });
  }
}
