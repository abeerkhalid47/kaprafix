import type { Filter } from 'mongodb';
import { getDb, isMongoConfigured } from './mongodb-client';
import type { PaymentMethodConfig, StoreSettings } from './types';

const SETTINGS_DOC_ID = 'store_settings';
const SETTINGS_FILTER = { _id: SETTINGS_DOC_ID } as unknown as Filter<Record<string, unknown>>;

export const DEFAULT_PAYMENT_METHODS: PaymentMethodConfig[] = [
  {
    id: 'cod',
    label: 'Cash On Delivery (COD)',
    enabled: true,
    fee: 200,
    instructions: 'Pay in cash to the rider when your order arrives.',
  },
  {
    id: 'bank_transfer',
    label: 'Bank Transfer',
    enabled: true,
    fee: 80,
    bankName: 'Meezan Bank Limited',
    accountTitle: 'ABEER KHALID',
    accountNumber: '00300115740934',
    instructions:
      'IBAN: PK68MEZN0000300115740934. Transfer the total amount to our bank account and upload your payment receipt below.',
  },
  {
    id: 'easypaisa',
    label: 'Easypaisa',
    enabled: false,
    fee: 0,
    accountTitle: '',
    accountNumber: '',
    instructions: 'Send payment via Easypaisa and upload your transaction screenshot below.',
  },
  {
    id: 'jazzcash',
    label: 'JazzCash',
    enabled: false,
    fee: 0,
    accountTitle: '',
    accountNumber: '',
    instructions: 'Send payment via JazzCash and upload your transaction screenshot below.',
  },
];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'KAPRAFIX',
  deliveryFee: 200,
  freeShippingThreshold: 0,
  adminAlertEmail: process.env.ADMIN_ALERT_EMAIL || 'kaprafix@gmail.com',
  sendStatusEmails: true,
  paymentMethods: DEFAULT_PAYMENT_METHODS,
};

function mergePaymentMethods(raw: unknown, fallbackCodFee = 200): PaymentMethodConfig[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_PAYMENT_METHODS.map((def) => ({
      ...def,
      fee: def.id === 'cod' ? fallbackCodFee : def.fee ?? 0,
    }));
  }
  const byId = new Map<string, PaymentMethodConfig>();
  for (const item of raw) {
    if (item && typeof item === 'object' && 'id' in item) {
      const m = item as PaymentMethodConfig;
      byId.set(m.id, m);
    }
  }
  return DEFAULT_PAYMENT_METHODS.map((def) => {
    const saved = byId.get(def.id);
    const defaultFee = def.id === 'cod' ? fallbackCodFee : def.fee ?? 0;
    const rawFee = saved?.fee;
    const sanitizedFee =
      typeof rawFee === 'number' && Number.isFinite(rawFee) && rawFee >= 0
        ? Math.round(rawFee)
        : defaultFee;
    return saved ? { ...def, ...saved, fee: sanitizedFee } : { ...def, fee: defaultFee };
  });
}

export async function getStoreSettings(): Promise<StoreSettings> {
  if (!isMongoConfigured()) {
    return DEFAULT_STORE_SETTINGS;
  }

  try {
    const db = await getDb();
    const doc = await db.collection('settings').findOne(SETTINGS_FILTER);
    if (!doc) {
      return DEFAULT_STORE_SETTINGS;
    }

    const deliveryFee =
      typeof doc.deliveryFee === 'number' && doc.deliveryFee >= 0 ? doc.deliveryFee : 200;

    return {
      storeName:
        typeof doc.storeName === 'string' && doc.storeName.trim() ? doc.storeName : 'KAPRAFIX',
      deliveryFee,
      freeShippingThreshold:
        typeof doc.freeShippingThreshold === 'number' && doc.freeShippingThreshold >= 0
          ? doc.freeShippingThreshold
          : 0,
      adminAlertEmail:
        typeof doc.adminAlertEmail === 'string'
          ? doc.adminAlertEmail
          : process.env.ADMIN_ALERT_EMAIL || 'kaprafix@gmail.com',
      sendStatusEmails: typeof doc.sendStatusEmails === 'boolean' ? doc.sendStatusEmails : true,
      paymentMethods: mergePaymentMethods(doc.paymentMethods, deliveryFee),
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt as string | Date).toISOString() : undefined,
    };
  } catch (error) {
    console.warn('[Settings] Failed to read settings from MongoDB, using defaults:', error);
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function updateStoreSettings(
  updates: Partial<StoreSettings>
): Promise<StoreSettings> {
  const db = await getDb();
  const current = await getStoreSettings();

  const nextDeliveryFee =
    typeof updates.deliveryFee === 'number' &&
    !Number.isNaN(updates.deliveryFee) &&
    updates.deliveryFee >= 0
      ? Math.round(updates.deliveryFee)
      : current.deliveryFee;

  const nextSettings: StoreSettings = {
    storeName:
      typeof updates.storeName === 'string' && updates.storeName.trim()
        ? updates.storeName.trim()
        : current.storeName,
    deliveryFee: nextDeliveryFee,
    freeShippingThreshold:
      typeof updates.freeShippingThreshold === 'number' &&
      !Number.isNaN(updates.freeShippingThreshold) &&
      updates.freeShippingThreshold >= 0
        ? Math.round(updates.freeShippingThreshold)
        : current.freeShippingThreshold,
    adminAlertEmail:
      typeof updates.adminAlertEmail === 'string'
        ? updates.adminAlertEmail.trim()
        : current.adminAlertEmail,
    sendStatusEmails:
      typeof updates.sendStatusEmails === 'boolean'
        ? updates.sendStatusEmails
        : current.sendStatusEmails,
    paymentMethods: updates.paymentMethods
      ? mergePaymentMethods(updates.paymentMethods, nextDeliveryFee)
      : current.paymentMethods,
    updatedAt: new Date().toISOString(),
  };

  await db.collection('settings').updateOne(
    SETTINGS_FILTER,
    {
      $set: {
        ...nextSettings,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  return nextSettings;
}
