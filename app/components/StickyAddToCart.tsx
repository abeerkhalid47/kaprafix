'use client';
import { useCart } from '@/context/CartContext';
import type { StoreProduct } from '@/lib/types';
import { formatPKR } from '@/lib/types';

export default function StickyAddToCart({ product }: { product: StoreProduct }) {
  const { addItem, isLoading } = useCart();
  const variant = product.variants[0];
  if (!variant) return null;

  return (
    <div className="sticky-bar" role="complementary" aria-label="Quick add to cart">
      <div className="sticky-bar__info">
        <span className="sticky-bar__price">{formatPKR(variant.price)}</span>
        {variant.compareAtPrice && (
          <span className="sticky-bar__orig">{formatPKR(variant.compareAtPrice)}</span>
        )}
      </div>
      <button
        id="sticky-atc-btn"
        className="btn btn-primary btn-lg sticky-bar__btn"
        onClick={() => addItem(variant.id, 1, product)}
        disabled={isLoading || !variant.availableForSale}
      >
        {isLoading ? 'Adding…' : 'Add to Cart'}
      </button>
    </div>
  );
}
