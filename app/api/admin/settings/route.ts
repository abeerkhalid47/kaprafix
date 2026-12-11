import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth';
import { getStoreSettings, updateStoreSettings } from '@/lib/settings';
import type { StoreSettings } from '@/lib/types';

export async function GET() {
  try {
    await requireAdminSession();
    const settings = await getStoreSettings();
    return NextResponse.json({ settings });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Settings GET]', error);
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdminSession();
    const body = (await request.json()) as Partial<StoreSettings>;
    const updated = await updateStoreSettings(body);
    return NextResponse.json({ success: true, settings: updated });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Settings PUT]', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
