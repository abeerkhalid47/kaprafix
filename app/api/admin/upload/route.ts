import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth';
import { isCloudinaryConfigured, uploadImageToCloudinary } from '@/lib/cloudinary';

const MAX_UPLOAD_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(request: Request) {
  try {
    await requireAdminSession();

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: 'Cloudinary is not configured. Check your .env variables.' },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file !== 'object' || !('arrayBuffer' in file)) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    const f = file as File;
    if (f.size > MAX_UPLOAD_SIZE) {
      return NextResponse.json({ error: 'Image size must be under 10MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await f.arrayBuffer());
    const uploaded = await uploadImageToCloudinary(buffer, 'kaprafix/products');

    return NextResponse.json({
      success: true,
      url: uploaded.url,
      publicId: uploaded.publicId,
      width: uploaded.width,
      height: uploaded.height,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Upload POST]', error);
    return NextResponse.json({ error: 'Failed to upload image.' }, { status: 500 });
  }
}
