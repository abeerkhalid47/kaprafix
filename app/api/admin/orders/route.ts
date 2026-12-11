import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/mongodb-client';
import type { OrderRecord } from '@/lib/types';

export async function GET(request: Request) {
  try {
    await requireAdminSession();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status')?.trim();
    const search = searchParams.get('search')?.trim();
    const since = searchParams.get('since')?.trim();

    const filter: Record<string, unknown> = {};
    if (status && status !== 'All') {
      filter.status = status;
    }
    if (since) {
      const sinceDate = new Date(since);
      if (!Number.isNaN(sinceDate.getTime())) {
        filter.createdAt = { $gt: sinceDate };
      }
    }
    if (search) {
      const regex = { $regex: search, $options: 'i' };
      filter.$or = [
        { orderNumber: regex },
        { 'customer.firstName': regex },
        { 'customer.lastName': regex },
        { 'customer.phone': regex },
        { 'customer.email': regex },
        { 'shippingAddress.city': regex },
      ];
    }

    const db = await getDb();
    const docs = await db
      .collection('orders')
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    const orders: OrderRecord[] = docs.map((doc) => ({
      id: doc._id.toString(),
      orderNumber: String(doc.orderNumber || ''),
      customer: doc.customer,
      shippingAddress: doc.shippingAddress,
      items: Array.isArray(doc.items) ? doc.items : [],
      subtotal: Number(doc.subtotal) || 0,
      shippingFee: Number(doc.shippingFee) || 0,
      totalPrice: Number(doc.totalPrice) || 0,
      paymentMethod: String(doc.paymentMethod || 'Cash On Delivery (COD)'),
      paymentMethodId: doc.paymentMethodId,
      paymentReceipt: doc.paymentReceipt,
      status: doc.status || 'Pending',
      note: doc.note || '',
      adminNote: doc.adminNote || '',
      createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
    }));

    const totalOrders = orders.length;
    const pendingCount = orders.filter((o) => o.status === 'Pending').length;
    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + o.totalPrice, 0);

    return NextResponse.json({
      orders,
      summary: { totalOrders, pendingCount, totalRevenue },
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Orders GET]', error);
    return NextResponse.json({ error: 'Failed to load orders' }, { status: 500 });
  }
}
