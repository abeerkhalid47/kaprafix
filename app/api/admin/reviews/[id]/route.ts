import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/mongodb-client';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession();
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid review ID.' }, { status: 400 });
    }

    const body = (await request.json()) as { status?: 'published' | 'pending' };
    const status = body.status === 'pending' ? 'pending' : 'published';

    const db = await getDb();
    await db
      .collection('reviews')
      .updateOne({ _id: new ObjectId(id) }, { $set: { status, updatedAt: new Date() } });

    return NextResponse.json({ success: true, status });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Review PATCH]', error);
    return NextResponse.json({ error: 'Failed to update review' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession();
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid review ID.' }, { status: 400 });
    }

    const db = await getDb();
    const res = await db.collection('reviews').deleteOne({ _id: new ObjectId(id) });
    if (res.deletedCount === 0) {
      return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Review DELETE]', error);
    return NextResponse.json({ error: 'Failed to delete review' }, { status: 500 });
  }
}
