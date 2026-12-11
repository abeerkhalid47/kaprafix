import { NextResponse } from 'next/server';
import { getDb, isMongoConfigured } from '@/lib/mongodb-client';
import { getAdminCookieOptions, hashPassword, signAdminSession } from '@/lib/auth';

export async function GET() {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ needsSetup: false, mongoConfigured: false });
    }
    const db = await getDb();
    const count = await db.collection('admins').countDocuments();
    return NextResponse.json({ needsSetup: count === 0, mongoConfigured: true });
  } catch (error) {
    console.error('[Admin Setup GET]', error);
    return NextResponse.json({ needsSetup: false, error: 'Database check failed' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ error: 'MONGODB_URI is not configured.' }, { status: 500 });
    }

    const db = await getDb();
    const existingCount = await db.collection('admins').countDocuments();
    if (existingCount > 0) {
      return NextResponse.json(
        { error: 'Admin account already exists. Please log in.' },
        { status: 403 }
      );
    }

    const body = (await request.json()) as { name?: string; email?: string; password?: string };
    const name = body.name?.trim() || 'Admin';
    const email = body.email?.trim().toLowerCase() || '';
    const password = body.password || '';

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    const now = new Date();
    const passwordHash = hashPassword(password);
    const result = await db.collection('admins').insertOne({
      name,
      email,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });

    const token = signAdminSession({
      adminId: result.insertedId.toString(),
      email,
      name,
    });

    const response = NextResponse.json({
      success: true,
      admin: { id: result.insertedId.toString(), name, email },
    });
    response.cookies.set({ ...getAdminCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error('[Admin Setup POST]', error);
    return NextResponse.json({ error: 'Failed to create admin account.' }, { status: 500 });
  }
}
