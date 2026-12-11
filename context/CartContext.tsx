'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { trackAddToCart, trackInitiateCheckout } from '@/lib/pixel';
import type { StoreProduct } from '@/lib/types';

export interface CartLineItem {
  id: string; // variantId
  quantity: number;
  merchandise: {
    id: string;
    title: string;
    price: { amount: string; currencyCode: string };
    product: {
      id?: string;
      title: string;
      imageUrl: string | null;
      imageAlt: string | null;
    };
  };
}

export interface Cart {
  id: string;
  lines: CartLineItem[];
  totalAmount: { amount: string; currencyCode: string };
}

export interface CartContextValue {
  cart: Cart | null;
  isOpen: boolean;
  isLoading: boolean;
  itemCount: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (variantId: string, quantity: number, product?: StoreProduct) => Promise<void>;
  updateItem: (lineId: string, quantity: number) => Promise<void>;
  removeItem: (lineId: string) => Promise<void>;
  clearCart: () => void;
  checkout: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);
const CART_STORAGE_KEY = 'kaprafix-cart-v1';

function buildCart(lines: CartLineItem[]): Cart {
  const total = lines.reduce(
    (sum, l) => sum + (parseFloat(l.merchandise.price.amount) || 0) * l.quantity,
    0
  );
  return {
    id: 'local-cart',
    lines,
    totalAmount: {
      amount: total.toFixed(2),
      currencyCode: 'PKR',
    },
  };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartLineItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          Promise.resolve().then(() => setCart(buildCart(parsed)));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistLines = useCallback((lines: CartLineItem[]) => {
    const nextCart = lines.length > 0 ? buildCart(lines) : null;
    setCart(nextCart);
    try {
      if (lines.length > 0) {
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
      } else {
        localStorage.removeItem(CART_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const itemCount = cart?.lines.reduce((sum, l) => sum + l.quantity, 0) ?? 0;

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const clearCart = useCallback(() => {
    setCart(null);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const addItem = useCallback(
    async (variantId: string, quantity: number, productArg?: StoreProduct) => {
      setIsLoading(true);
      try {
        let product = productArg;
        if (!product) {
          const res = await fetch('/api/products');
          if (res.ok) {
            const data = (await res.json()) as { products?: StoreProduct[] };
            product =
              data.products?.find((p) => p.variants.some((v) => v.id === variantId)) ||
              data.products?.[0];
          }
        }

        const variant =
          product?.variants.find((v) => v.id === variantId) || product?.variants[0];
        if (!product || !variant) return;

        const currentLines = cart?.lines ? [...cart.lines] : [];
        const existingIdx = currentLines.findIndex((l) => l.merchandise.id === variant.id);

        if (existingIdx >= 0) {
          currentLines[existingIdx] = {
            ...currentLines[existingIdx],
            quantity: currentLines[existingIdx].quantity + quantity,
          };
        } else {
          currentLines.push({
            id: variant.id,
            quantity,
            merchandise: {
              id: variant.id,
              title: variant.title,
              price: {
                amount: Number(variant.price).toFixed(2),
                currencyCode: 'PKR',
              },
              product: {
                id: product.id,
                title: product.title,
                imageUrl: variant.image || product.images[0]?.url || '/images/product-1.png',
                imageAlt: product.images[0]?.altText || product.title,
              },
            },
          });
        }

        persistLines(currentLines);

        trackAddToCart({
          content_ids: [variant.id],
          content_name: `${product.title} — ${variant.title}`,
          value: Number(variant.price) * quantity,
          currency: 'PKR',
          quantity,
        });

        setIsOpen(true);
      } finally {
        setIsLoading(false);
      }
    },
    [cart, persistLines]
  );

  const updateItem = useCallback(
    async (lineId: string, quantity: number) => {
      const currentLines = cart?.lines ? [...cart.lines] : [];
      if (quantity <= 0) {
        persistLines(currentLines.filter((l) => l.id !== lineId));
        return;
      }
      persistLines(
        currentLines.map((l) => (l.id === lineId ? { ...l, quantity } : l))
      );
    },
    [cart, persistLines]
  );

  const removeItem = useCallback(
    async (lineId: string) => {
      const currentLines = cart?.lines ? [...cart.lines] : [];
      persistLines(currentLines.filter((l) => l.id !== lineId));
    },
    [cart, persistLines]
  );

  const checkout = useCallback(() => {
    if (!cart || cart.lines.length === 0) return;

    const totalNum = parseFloat(cart.totalAmount.amount) || 0;
    const numItems = cart.lines.reduce((acc, l) => acc + l.quantity, 0);

    trackInitiateCheckout({
      content_ids: cart.lines.map((l) => l.merchandise.id),
      contents: cart.lines.map((l) => ({
        id: l.merchandise.id,
        quantity: l.quantity,
        item_price: parseFloat(l.merchandise.price.amount) || 0,
        title: l.merchandise.product.title,
      })),
      num_items: numItems,
      value: totalNum,
      currency: 'PKR',
    });

    closeCart();
    router.push('/checkout');
  }, [cart, closeCart, router]);

  return (
    <CartContext.Provider
      value={{
        cart,
        isOpen,
        isLoading,
        itemCount,
        openCart,
        closeCart,
        addItem,
        updateItem,
        removeItem,
        clearCart,
        checkout,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
