import { Metadata } from 'next';
import { getPublicProduct } from '@/lib/products';
import { getStoreSettings } from '@/lib/settings';
import CheckoutClient from './CheckoutClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Secure Checkout | Kaprafix — Cash on Delivery Pakistan',
  description:
    'Fast & Secure Cash on Delivery checkout for Kaprafix hem tape. Delivered in 2-3 business days across Pakistan.',
};

export default async function CheckoutPage() {
  const [product, settings] = await Promise.all([
    getPublicProduct(),
    getStoreSettings(),
  ]);

  return <CheckoutClient product={product} initialSettings={settings} />;
}
