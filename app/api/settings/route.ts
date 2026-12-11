import { NextResponse } from 'next/server';
import { getStoreSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getStoreSettings();
    const enabledPaymentMethods = settings.paymentMethods.filter((m) => m.enabled);
    return NextResponse.json({
      storeName: settings.storeName,
      deliveryFee: settings.deliveryFee,
      freeShippingThreshold: settings.freeShippingThreshold,
      paymentMethods:
        enabledPaymentMethods.length > 0 ? enabledPaymentMethods : settings.paymentMethods,
    });
  } catch (error) {
    console.error('[API /settings] Failed to load settings:', error);
    return NextResponse.json({ error: 'Failed to load store settings' }, { status: 500 });
  }
}
