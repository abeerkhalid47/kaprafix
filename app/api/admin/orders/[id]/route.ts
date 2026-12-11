import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/mongodb-client';
import { getStoreSettings } from '@/lib/settings';
import { sendOrderStatusUpdateEmail } from '@/lib/email';
import { ORDER_STATUSES, type OrderRecord, type OrderStatus } from '@/lib/types';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession();
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid order ID.' }, { status: 400 });
    }

    const body = (await request.json()) as { status?: OrderStatus; adminNote?: string };
    const db = await getDb();
    const existing = await db.collection('orders').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    let statusChanged = false;
    let nextStatus: OrderStatus = existing.status;

    if (body.status && ORDER_STATUSES.includes(body.status)) {
      if (body.status !== existing.status) {
        statusChanged = true;
      }
      nextStatus = body.status;
      updates.status = body.status;
    }

    if (typeof body.adminNote === 'string') {
      updates.adminNote = body.adminNote.trim();
    }

    await db.collection('orders').updateOne({ _id: new ObjectId(id) }, { $set: updates });
    const updatedDoc = await db.collection('orders').findOne({ _id: new ObjectId(id) });

    if (updatedDoc && statusChanged) {
      const settings = await getStoreSettings();
      if (settings.sendStatusEmails) {
        const orderRecord: OrderRecord = {
          id: updatedDoc._id.toString(),
          orderNumber: String(updatedDoc.orderNumber || ''),
          customer: updatedDoc.customer,
          shippingAddress: updatedDoc.shippingAddress,
          items: updatedDoc.items || [],
          subtotal: Number(updatedDoc.subtotal) || 0,
          shippingFee: Number(updatedDoc.shippingFee) || 0,
          totalPrice: Number(updatedDoc.totalPrice) || 0,
          paymentMethod: String(updatedDoc.paymentMethod || ''),
          paymentMethodId: updatedDoc.paymentMethodId,
          paymentReceipt: updatedDoc.paymentReceipt,
          status: nextStatus,
          note: updatedDoc.note,
          adminNote: updatedDoc.adminNote,
          createdAt: new Date(updatedDoc.createdAt).toISOString(),
          updatedAt: new Date(updatedDoc.updatedAt).toISOString(),
        };
        await sendOrderStatusUpdateEmail(orderRecord, nextStatus);
      }
    }

    return NextResponse.json({
      success: true,
      order: updatedDoc
        ? {
            id: updatedDoc._id.toString(),
            orderNumber: updatedDoc.orderNumber,
            status: updatedDoc.status,
            adminNote: updatedDoc.adminNote,
            updatedAt: new Date(updatedDoc.updatedAt).toISOString(),
          }
        : null,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Order PATCH]', error);
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession();
    const { id } = await context.params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid order ID.' }, { status: 400 });
    }

    const db = await getDb();
    const res = await db.collection('orders').deleteOne({ _id: new ObjectId(id) });
    if (res.deletedCount === 0) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'UNAUTHORIZED') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.error('[Admin Order DELETE]', error);
    return NextResponse.json({ error: 'Failed to delete order' }, { status: 500 });
  }
}
