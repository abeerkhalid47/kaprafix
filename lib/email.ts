import { Resend } from 'resend';
import type { OrderRecord, OrderStatus } from './types';

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return new Resend(apiKey);
}

function getFromEmail(): string {
  return process.env.RESEND_FROM_EMAIL?.trim() || 'KapraFix <onboarding@resend.dev>';
}

function formatPKR(amount: number): string {
  return `Rs. ${Number(amount || 0).toLocaleString('en-PK')}`;
}

function renderItemsRowsHtml(order: OrderRecord): string {
  return order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #eceae4;font-size:14px;color:#20201d;">
          <strong>${item.title}</strong>
          ${item.variantTitle ? `<div style="font-size:12px;color:#6c6a64;">Variant: ${item.variantTitle}</div>` : ''}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #eceae4;font-size:14px;color:#6c6a64;text-align:center;">
          × ${item.quantity}
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #eceae4;font-size:14px;color:#20201d;text-align:right;font-weight:600;">
          ${formatPKR(item.price * item.quantity)}
        </td>
      </tr>`
    )
    .join('');
}

function renderPaymentReceiptHtml(order: OrderRecord): string {
  const receiptUrl = order.paymentReceipt?.url;
  if (!receiptUrl) return '';
  return `
    <div style="margin-top:16px;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
      <div style="font-size:13px;font-weight:700;color:#1e293b;margin-bottom:8px;">
        Payment Receipt / Transaction Screenshot
      </div>
      <a href="${receiptUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;">
        <img src="${receiptUrl}" alt="Payment Receipt" style="max-width:100%;max-height:280px;border-radius:6px;border:1px solid #e4e4e7;display:block;" />
      </a>
      <div style="margin-top:8px;font-size:12px;">
        <a href="${receiptUrl}" target="_blank" rel="noopener noreferrer" style="color:#0f766e;font-weight:600;text-decoration:underline;">
          View Full-Size Receipt
        </a>
      </div>
    </div>
  `;
}

export async function sendCustomerOrderConfirmationEmail(order: OrderRecord): Promise<void> {
  const toEmail = order.customer.email?.trim();
  if (!toEmail) return;

  const resend = getResendClient();
  if (!resend) {
    console.info('[Email] RESEND_API_KEY not set; skipping customer confirmation email.');
    return;
  }

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f8fafc;color:#1e293b;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
        <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">Thank you for your order, ${order.customer.firstName}!</h1>
        <p style="margin:0 0 20px;font-size:14px;color:#475569;">
          We have received your order <strong>${order.orderNumber}</strong> and our team will confirm it shortly.
        </p>

        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          ${renderItemsRowsHtml(order)}
        </table>

        <div style="font-size:14px;color:#475569;line-height:1.8;">
          <div style="display:flex;justify-content:space-between;">
            <span>Subtotal:</span>
            <strong>${formatPKR(order.subtotal)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span>Delivery Fee:</span>
            <strong>${order.shippingFee === 0 ? 'FREE' : formatPKR(order.shippingFee)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:16px;color:#0f172a;margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0;">
            <span>Total (${order.paymentMethod}):</span>
            <strong>${formatPKR(order.totalPrice)}</strong>
          </div>
        </div>

        <div style="margin-top:20px;padding:14px;background:#f8fafc;border-radius:8px;font-size:13px;color:#334155;">
          <strong>Delivery Address:</strong><br/>
          ${order.customer.firstName} ${order.customer.lastName}<br/>
          ${order.shippingAddress.address1}${order.shippingAddress.address2 ? `, ${order.shippingAddress.address2}` : ''}<br/>
          ${order.shippingAddress.city}${order.shippingAddress.province ? `, ${order.shippingAddress.province}` : ''}<br/>
          Phone: ${order.customer.phone}
        </div>
        ${renderPaymentReceiptHtml(order)}
      </div>
    </div>
  `;

  try {
    await resend.emails.send({
      from: getFromEmail(),
      to: toEmail,
      subject: `Order Confirmed: ${order.orderNumber} — KAPRAFIX`,
      html,
    });
  } catch (error) {
    console.error('[Email] Failed to send customer order confirmation:', error);
  }
}

export async function sendAdminNewOrderAlertEmail(
  order: OrderRecord,
  adminEmail?: string
): Promise<void> {
  const recipient = (adminEmail || process.env.ADMIN_ALERT_EMAIL || 'kaprafix@gmail.com').trim();
  if (!recipient) return;

  const resend = getResendClient();
  if (!resend) {
    console.info('[Email] RESEND_API_KEY not set; skipping admin alert email.');
    return;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';
  const adminLink = siteUrl ? `${siteUrl.replace(/\/$/, '')}/admin` : '/admin';

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f5f5f4;color:#18181b;">
      <div style="background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:24px;">
        <div style="display:inline-block;background:#dcfce7;color:#166534;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;margin-bottom:12px;">
          NEW ORDER ALERT
        </div>
        <h2 style="margin:0 0 6px;font-size:20px;">Order ${order.orderNumber} — ${formatPKR(order.totalPrice)}</h2>
        <p style="margin:0 0 18px;font-size:14px;color:#52525b;">
          Customer: <strong>${order.customer.firstName} ${order.customer.lastName}</strong> (${order.customer.phone})
          ${order.customer.email ? `• ${order.customer.email}` : ''}
        </p>

        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          ${renderItemsRowsHtml(order)}
        </table>

        <div style="padding:12px;background:#fafafa;border-radius:8px;font-size:13px;color:#3f3f46;margin-bottom:16px;">
          <strong>Shipping Address:</strong><br/>
          ${order.shippingAddress.address1}${order.shippingAddress.address2 ? `, ${order.shippingAddress.address2}` : ''}<br/>
          ${order.shippingAddress.city}${order.shippingAddress.province ? `, ${order.shippingAddress.province}` : ''}<br/>
          <strong>Payment:</strong> ${order.paymentMethod}<br/>
          <strong>Delivery / Payment Fee:</strong> ${order.shippingFee === 0 ? 'FREE' : formatPKR(order.shippingFee)}<br/>
          ${order.note ? `<strong>Customer Note:</strong> ${order.note}<br/>` : ''}
        </div>
        ${renderPaymentReceiptHtml(order)}

        <a href="${adminLink}" style="display:inline-block;margin-top:16px;background:#18181b;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:600;">
          Open Admin Dashboard
        </a>
      </div>
    </div>
  `;

  try {
    await resend.emails.send({
      from: getFromEmail(),
      to: recipient,
      subject: `🛍️ New Order ${order.orderNumber} (${formatPKR(order.totalPrice)}) — ${order.customer.firstName}`,
      html,
    });
  } catch (error) {
    console.error('[Email] Failed to send admin new order alert:', error);
  }
}

export async function sendOrderStatusUpdateEmail(
  order: OrderRecord,
  newStatus: OrderStatus
): Promise<void> {
  const toEmail = order.customer.email?.trim();
  if (!toEmail) return;
  if (newStatus !== 'Shipped' && newStatus !== 'Delivered') return;

  const resend = getResendClient();
  if (!resend) return;

  const statusMessage =
    newStatus === 'Shipped'
      ? `Great news! Your order <strong>${order.orderNumber}</strong> has been dispatched and is on its way to ${order.shippingAddress.city}.`
      : `Your order <strong>${order.orderNumber}</strong> has been marked as <strong>Delivered</strong>. Thank you for shopping with KapraFix!`;

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f8fafc;color:#1e293b;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
        <h2 style="margin:0 0 10px;font-size:20px;">Order ${order.orderNumber} — ${newStatus}</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#475569;line-height:1.6;">
          Hi ${order.customer.firstName},<br/><br/>
          ${statusMessage}
        </p>
        <p style="margin:0;font-size:13px;color:#64748b;">
          Total Amount (${order.paymentMethod}): <strong>${formatPKR(order.totalPrice)}</strong>
        </p>
      </div>
    </div>
  `;

  try {
    await resend.emails.send({
      from: getFromEmail(),
      to: toEmail,
      subject: `Your Order ${order.orderNumber} is ${newStatus} — KAPRAFIX`,
      html,
    });
  } catch (error) {
    console.error('[Email] Failed to send status update email:', error);
  }
}
