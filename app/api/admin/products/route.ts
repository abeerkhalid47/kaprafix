import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/mongodb-client';
import { getAllAdminProducts, slugifyHandle } from '@/lib/products';
import type { ProductImage, ProductVariant } from '@/lib/types';

export async function GET() {
  try {
    await requireAdminSession();
    const products = await getAllAdminProducts();
    return NextResponse.json({ products });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Products GET]', error);
    return NextResponse.json({ error: 'Failed to load products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminSession();
    const body = (await request.json()) as {
      title?: string;
      description?: string;
      handle?: string;
      active?: boolean;
      images?: ProductImage[];
      variants?: ProductVariant[];
    };

    const title = body.title?.trim();
    if (!title) {
      return NextResponse.json({ error: 'Product title is required.' }, { status: 400 });
    }

    const images: ProductImage[] = Array.isArray(body.images)
      ? body.images.filter((img) => img && img.url)
      : [];

    const variants: ProductVariant[] =
      Array.isArray(body.variants) && body.variants.length > 0
        ? body.variants.map((v, idx) => {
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
              image: v.image || images[0]?.url,
            };
          })
        : [
            {
              id: `var-${Date.now()}-1`,
              title: 'Default',
              price: 999,
              stock: 100,
              availableForSale: true,
              image: images[0]?.url,
            },
          ];

    const now = new Date();
    const doc = {
      title,
      description: body.description?.trim() || '',
      handle: slugifyHandle(body.handle?.trim() || title),
      price: variants[0].price,
      compareAtPrice: variants[0].compareAtPrice,
      active: body.active !== false,
      images,
      variants,
      createdAt: now,
      updatedAt: now,
    };

    const db = await getDb();
    const res = await db.collection('products').insertOne(doc);

    return NextResponse.json({
      success: true,
      product: {
        id: res.insertedId.toString(),
        ...doc,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Products POST]', error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}
