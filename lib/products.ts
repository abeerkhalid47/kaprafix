import { ObjectId } from 'mongodb';
import { getDb, isMongoConfigured } from './mongodb-client';
import type { ProductImage, ProductVariant, StoreProduct } from './types';

export const DEFAULT_PRODUCT: StoreProduct = {
  id: 'default-easy-fit-tape',
  title: 'Easy Fit Tape — No-Stitch Hem Tape',
  description:
    'No-Stitch Hem Tape is a premium iron-on fabric adhesive designed to shorten, repair, and adjust clothing without the need for sewing. Whether your pants are too long, a skirt needs hemming, or a dress requires a quick adjustment, this tape creates a strong, clean, and nearly invisible bond in just minutes.',
  handle: 'easy-fit-tape',
  price: 999,
  compareAtPrice: 1999,
  active: true,
  images: [
    { url: '/images/product-1.png', altText: 'Easy Fit Tape Roll' },
    { url: '/images/product-2.png', altText: 'How to use Easy Fit Tape' },
    { url: '/images/product-3.png', altText: 'Before and After Results' },
  ],
  variants: [
    {
      id: 'kfx-pack-1',
      title: '1 Pack',
      sku: 'KFX-TAPE-1',
      price: 999,
      compareAtPrice: 1999,
      stock: 100,
      availableForSale: true,
      image: '/images/product-1.png',
    },
    {
      id: 'kfx-pack-3',
      title: '3 Pack (Save 20%)',
      sku: 'KFX-TAPE-3',
      price: 2399,
      compareAtPrice: 5997,
      stock: 100,
      availableForSale: true,
      image: '/images/product-1.png',
    },
    {
      id: 'kfx-pack-5',
      title: '5 Pack (Save 35%)',
      sku: 'KFX-TAPE-5',
      price: 3249,
      compareAtPrice: 9995,
      stock: 100,
      availableForSale: true,
      image: '/images/product-1.png',
    },
  ],
};

function mapDocToProduct(doc: Record<string, unknown>): StoreProduct {
  const images: ProductImage[] = Array.isArray(doc.images)
    ? doc.images.map((raw) => {
        const img = raw as Record<string, unknown>;
        return {
          url: String(img.url || ''),
          publicId: img.publicId ? String(img.publicId) : undefined,
          altText: img.altText ? String(img.altText) : String(doc.title || ''),
        };
      })
    : [];

  const variants: ProductVariant[] = Array.isArray(doc.variants)
    ? doc.variants.map((raw, idx: number) => {
        const v = raw as Record<string, unknown>;
        const stock = typeof v.stock === 'number' ? v.stock : 100;
        const availableForSale =
          typeof v.availableForSale === 'boolean' ? v.availableForSale && stock > 0 : stock > 0;
        return {
          id: String(v.id || `var-${idx + 1}`),
          title: String(v.title || `Option ${idx + 1}`),
          sku: v.sku ? String(v.sku) : undefined,
          price: Number(v.price) || 0,
          compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : undefined,
          stock,
          availableForSale,
          image: v.image ? String(v.image) : images[0]?.url,
        };
      })
    : [];

  const primaryPrice = variants[0]?.price ?? (Number(doc.price) || 0);
  const primaryCompareAt =
    variants[0]?.compareAtPrice ?? (doc.compareAtPrice ? Number(doc.compareAtPrice) : undefined);

  return {
    id: String((doc._id as { toString(): string })?.toString() || ''),
    title: String(doc.title || 'Untitled Product'),
    description: String(doc.description || ''),
    handle: String(doc.handle || 'product'),
    price: primaryPrice,
    compareAtPrice: primaryCompareAt,
    active: doc.active !== false,
    images: images.length > 0 ? images : DEFAULT_PRODUCT.images,
    variants: variants.length > 0 ? variants : DEFAULT_PRODUCT.variants,
    createdAt: doc.createdAt ? new Date(doc.createdAt as string | Date).toISOString() : undefined,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string | Date).toISOString() : undefined,
  };
}

let seededOnce = false;

export async function ensureDefaultProductSeeded(): Promise<void> {
  if (!isMongoConfigured() || seededOnce) return;

  try {
    const db = await getDb();
    const count = await db.collection('products').countDocuments();
    if (count === 0) {
      const now = new Date();
      await db.collection('products').insertOne({
        title: DEFAULT_PRODUCT.title,
        description: DEFAULT_PRODUCT.description,
        handle: DEFAULT_PRODUCT.handle,
        price: DEFAULT_PRODUCT.price,
        compareAtPrice: DEFAULT_PRODUCT.compareAtPrice,
        active: true,
        images: DEFAULT_PRODUCT.images,
        variants: DEFAULT_PRODUCT.variants,
        createdAt: now,
        updatedAt: now,
      });
    }
    seededOnce = true;
  } catch (error) {
    console.warn('[Products] Failed to seed default product:', error);
  }
}

export async function getPublicProducts(limit = 20): Promise<StoreProduct[]> {
  if (!isMongoConfigured()) {
    return [DEFAULT_PRODUCT];
  }

  try {
    await ensureDefaultProductSeeded();
    const db = await getDb();
    const docs = await db
      .collection('products')
      .find({ active: { $ne: false } })
      .sort({ createdAt: 1 })
      .limit(limit)
      .toArray();

    if (docs.length === 0) {
      return [DEFAULT_PRODUCT];
    }

    return docs.map(mapDocToProduct);
  } catch (error) {
    console.error('[Products] Failed to fetch public products:', error);
    return [DEFAULT_PRODUCT];
  }
}

export async function getPublicProduct(handle?: string): Promise<StoreProduct> {
  if (!isMongoConfigured()) {
    return DEFAULT_PRODUCT;
  }

  try {
    await ensureDefaultProductSeeded();
    const db = await getDb();
    const query = handle ? { handle, active: { $ne: false } } : { active: { $ne: false } };

    const doc = await db.collection('products').findOne(query, { sort: { createdAt: 1 } });
    if (!doc) {
      const firstDoc = await db.collection('products').findOne({ active: { $ne: false } });
      return firstDoc ? mapDocToProduct(firstDoc) : DEFAULT_PRODUCT;
    }

    return mapDocToProduct(doc);
  } catch (error) {
    console.error('[Products] Failed to fetch public product:', error);
    return DEFAULT_PRODUCT;
  }
}

export async function getAllAdminProducts(): Promise<StoreProduct[]> {
  await ensureDefaultProductSeeded();
  const db = await getDb();
  const docs = await db.collection('products').find({}).sort({ createdAt: -1 }).toArray();
  return docs.map(mapDocToProduct);
}

export async function getProductById(id: string): Promise<StoreProduct | null> {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  const doc = await db.collection('products').findOne({ _id: new ObjectId(id) });
  return doc ? mapDocToProduct(doc) : null;
}

export function slugifyHandle(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `product-${Date.now()}`
  );
}

export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function getDiscountPercent(price: number, compareAtPrice?: number | null): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}
