import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/mongodb-client';
import { deleteImageFromCloudinary } from '@/lib/cloudinary';
import { slugifyHandle } from '@/lib/products';
import type { ProductImage, ProductVariant } from '@/lib/types';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession();
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
    }

    const body = (await request.json()) as {
      title?: string;
      description?: string;
      handle?: string;
      active?: boolean;
      images?: ProductImage[];
      variants?: ProductVariant[];
    };

    const db = await getDb();
    const existing = await db.collection('products').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof body.title === 'string' && body.title.trim()) {
      updates.title = body.title.trim();
    }
    if (typeof body.description === 'string') {
      updates.description = body.description.trim();
    }
    if (typeof body.handle === 'string' && body.handle.trim()) {
      updates.handle = slugifyHandle(body.handle);
    }
    if (typeof body.active === 'boolean') {
      updates.active = body.active;
    }
    if (Array.isArray(body.images)) {
      updates.images = body.images.filter((img) => img && img.url);
    }
    if (Array.isArray(body.variants) && body.variants.length > 0) {
      const normalizedVariants: ProductVariant[] = body.variants.map((v, idx) => {
        const stock = typeof v.stock === 'number' && v.stock >= 0 ? Math.round(v.stock) : 100;
        const price = typeof v.price === 'number' && v.price >= 0 ? Math.round(v.price) : 0;
        const compareAtPrice =
          typeof v.compareAtPrice === 'number' && v.compareAtPrice > price
            ? Math.round(v.compareAtPrice)
            : undefined;
        return {
          id: v.id?.trim() || `var-${Date.now()}-${idx + 1}`,
          title: v.title?.trim() || `Option ${idx + 1}`,
          sku: v.sku?.trim() || undefined,
          price,
          compareAtPrice,
          stock,
          availableForSale: v.availableForSale !== false && stock > 0,
          image: v.image,
        };
      });
      updates.variants = normalizedVariants;
      updates.price = normalizedVariants[0].price;
      updates.compareAtPrice = normalizedVariants[0].compareAtPrice;
    }

    await db.collection('products').updateOne({ _id: new ObjectId(id) }, { $set: updates });
    const updated = await db.collection('products').findOne({ _id: new ObjectId(id) });

    return NextResponse.json({
      success: true,
      product: updated
        ? {
            id: updated._id.toString(),
            title: updated.title,
            description: updated.description,
            handle: updated.handle,
            price: updated.price,
            compareAtPrice: updated.compareAtPrice,
            active: updated.active !== false,
            images: updated.images || [],
            variants: updated.variants || [],
          }
        : null,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Product PATCH]', error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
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
      return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
    }

    const db = await getDb();
    const existing = await db.collection('products').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    if (Array.isArray(existing.images)) {
      await Promise.allSettled(
        existing.images
          .map((img: ProductImage) => img.publicId)
          .filter((pid): pid is string => Boolean(pid))
          .map((pid) => deleteImageFromCloudinary(pid))
      );
    }

    await db.collection('products').deleteOne({ _id: new ObjectId(id) });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Product DELETE]', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}
