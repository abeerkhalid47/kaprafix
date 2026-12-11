'use client';

import { useEffect } from 'react';
import { trackProductView } from '@/lib/pixel';
import { trackTikTokEvent } from '@/lib/tiktok';
import type { StoreProduct } from '@/lib/types';

export default function ProductTracker({ product }: { product: StoreProduct }) {
  useEffect(() => {
    if (product) {
      const minPrice = product.variants[0]?.price ?? product.price ?? 0;
      trackProductView({
        content_ids: [product.id],
        content_name: product.title,
        value: minPrice,
        currency: 'PKR',
      });
      trackTikTokEvent('ViewContent', {
  content_type: 'product',
  content_ids: [product.id],
  description: product.title,
  value: minPrice,
  currency: 'PKR',
});
    }
  }, [product]);

  return null;
}
