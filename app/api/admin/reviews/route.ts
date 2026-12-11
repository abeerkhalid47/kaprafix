import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/mongodb-client';

export async function GET() {
  try {
    await requireAdminSession();
    const db = await getDb();
    const docs = await db.collection('reviews').find({}).sort({ createdAt: -1 }).limit(200).toArray();

    const reviews = docs.map((doc) => ({
      id: doc._id.toString(),
      name: String(doc.name || ''),
      location: String(doc.location || ''),
      rating: Number(doc.rating) || 5,
      text: String(doc.text || ''),
      label: String(doc.label || ''),
      imageUrls: Array.isArray(doc.imageUrls) ? doc.imageUrls : [],
      status: doc.status === 'pending' ? 'pending' : 'published',
      createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    }));

    return NextResponse.json({ reviews });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Reviews GET]', error);
    return NextResponse.json({ error: 'Failed to load reviews' }, { status: 500 });
  }
}
