export interface ProductImage {
  url: string;
  publicId?: string;
  altText?: string;
}

export interface ProductVariant {
  id: string;
  title: string;
  sku?: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  availableForSale: boolean;
  image?: string;
}

export interface StoreProduct {
  id: string;
  title: string;
  description: string;
  handle: string;
  price: number;
  compareAtPrice?: number;
  active?: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
  createdAt?: string;
  updatedAt?: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export interface OrderCustomer {
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
}

export interface OrderShippingAddress {
  address1: string;
  address2?: string;
  city: string;
  province?: string;
  zip?: string;
  country: string;
  phone: string;
}

export interface OrderLineItem {
  productId?: string;
  variantId?: string;
  title: string;
  variantTitle?: string;
  quantity: number;
  price: number;
  image?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customer: OrderCustomer;
  shippingAddress: OrderShippingAddress;
  items: OrderLineItem[];
  subtotal: number;
  shippingFee: number;
  totalPrice: number;
  paymentMethod: string;
  paymentMethodId?: PaymentMethodConfig['id'];
  paymentReceipt?: {
    url: string;
    publicId?: string;
  };
  status: OrderStatus;
  note?: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMethodConfig {
  id: 'cod' | 'bank_transfer' | 'jazzcash' | 'easypaisa';
  label: string;
  enabled: boolean;
  fee?: number;
  instructions?: string;
  accountTitle?: string;
  accountNumber?: string;
  bankName?: string;
}

export interface StoreSettings {
  storeName: string;
  deliveryFee: number;
  freeShippingThreshold: number;
  adminAlertEmail: string;
  sendStatusEmails: boolean;
  paymentMethods: PaymentMethodConfig[];
  updatedAt?: string;
}

export interface AdminSessionPayload {
  adminId: string;
  email: string;
  name: string;
  exp: number;
}

export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function getDiscountPercent(price: number, compareAtPrice?: number | null): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}
