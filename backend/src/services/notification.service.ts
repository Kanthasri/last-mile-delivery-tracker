import { prisma } from '../config/prisma';
import { NotificationChannel, OrderStatus } from '@prisma/client';
import { Resend } from 'resend';

const resendApiKey = process.env.RESEND_API_KEY;
const fromEmail = process.env.FROM_EMAIL || 'onboarding@resend.dev';
const resendClient = resendApiKey && resendApiKey.startsWith('re_') ? new Resend(resendApiKey) : null;

export class NotificationService {
  /**
   * Generates email subject line based on status
   */
  static getSubject(status: OrderStatus, trackingNumber: string): string {
    switch (status) {
      case OrderStatus.CREATED:
        return `📦 Order #${trackingNumber} Confirmed - Last-Mile Delivery Tracker`;
      case OrderStatus.ASSIGNED:
        return `🛵 Agent Assigned for Order #${trackingNumber}`;
      case OrderStatus.PICKED_UP:
        return `🚚 Package Picked Up - Order #${trackingNumber}`;
      case OrderStatus.IN_TRANSIT:
        return `🛣️ Package In Transit - Order #${trackingNumber}`;
      case OrderStatus.OUT_FOR_DELIVERY:
        return `🚀 Out for Delivery Today! - Order #${trackingNumber}`;
      case OrderStatus.DELIVERED:
        return `✅ Order #${trackingNumber} Successfully Delivered!`;
      case OrderStatus.FAILED:
        return `⚠️ Delivery Attempt Failed - Order #${trackingNumber} (Action Required)`;
      case OrderStatus.RESCHEDULED:
        return `📅 Delivery Rescheduled - Order #${trackingNumber}`;
      case OrderStatus.CANCELLED:
        return `❌ Order #${trackingNumber} Cancelled`;
      default:
        return `Order #${trackingNumber} Status Update: ${status}`;
    }
  }

  /**
   * Generates rich HTML email template
   */
  static getHtmlTemplate(order: any, status: OrderStatus, customMessage?: string): string {
    const trackingUrl = `http://localhost:5173/track/${order.trackingNumber}`;
    const rescheduleUrl = `http://localhost:5173/orders/${order.id}/reschedule`;

    const isFailed = status === OrderStatus.FAILED;
    const isDelivered = status === OrderStatus.DELIVERED;

    const accentColor = isFailed ? '#ef4444' : isDelivered ? '#10b981' : '#3b82f6';
    const dropAddrStr = typeof order.dropAddress === 'object'
      ? `${order.dropAddress?.line1}, ${order.dropAddress?.city} (${order.dropAddress?.pincode})`
      : `${order.dropAddress || ''}`;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
    .header { background: ${accentColor}; padding: 24px; text-align: center; color: #ffffff; }
    .header h1 { margin: 0; font-size: 22px; font-weight: 700; }
    .content { padding: 28px; }
    .status-badge { display: inline-block; padding: 6px 14px; background-color: ${accentColor}15; color: ${accentColor}; font-weight: 600; border-radius: 9999px; font-size: 14px; margin-bottom: 16px; border: 1px solid ${accentColor}40; }
    .card { background: #f8fafc; border-radius: 8px; padding: 18px; margin: 18px 0; border: 1px solid #e2e8f0; }
    .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 14px; }
    .label { color: #64748b; font-weight: 500; }
    .val { font-weight: 600; color: #0f172a; }
    .button { display: inline-block; padding: 12px 24px; background: #0f172a; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; margin-top: 16px; }
    .reschedule-btn { background: #ef4444; color: #ffffff !important; font-weight: 700; }
    .footer { padding: 20px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Unthink Last-Mile Delivery</h1>
    </div>
    <div class="content">
      <div class="status-badge">${status.replace(/_/g, ' ')}</div>
      <h2>${this.getSubject(status, order.trackingNumber)}</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        ${customMessage || `Your delivery status has been updated to <strong>${status}</strong>.`}
      </p>

      ${isFailed ? `
        <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin: 16px 0;">
          <h4 style="margin: 0 0 8px 0; color: #991b1b;">⚠️ Delivery Not Completed</h4>
          <p style="margin: 0; color: #b91c1c; font-size: 14px;"><strong>Reason:</strong> ${order.failureReason || 'Customer unavailable'}</p>
          ${order.failureNotes ? `<p style="margin: 4px 0 0 0; color: #7f1d1d; font-size: 13px;"><em>${order.failureNotes}</em></p>` : ''}
          <p style="margin: 12px 0 0 0; font-size: 14px; color: #450a0a;">Please choose a convenient new date/time slot so our driver can reattempt delivery.</p>
          <div style="text-align: center;">
            <a href="${rescheduleUrl}" class="button reschedule-btn">📅 Reschedule Delivery Now</a>
          </div>
        </div>
      ` : ''}

      <div class="card">
        <div class="row"><span class="label">Tracking Number:</span><span class="val">#${order.trackingNumber}</span></div>
        <div class="row"><span class="label">Order Type:</span><span class="val">${order.orderType}</span></div>
        <div class="row"><span class="label">Payment Type:</span><span class="val">${order.paymentType} (₹${order.totalAmount?.toFixed(2)})</span></div>
        <div class="row"><span class="label">Drop Address:</span><span class="val">${dropAddrStr}</span></div>
        ${order.agent?.name ? `<div class="row"><span class="label">Delivery Agent:</span><span class="val">${order.agent.name}</span></div>` : ''}
      </div>

      <div style="text-align: center; margin-top: 24px;">
        <a href="${trackingUrl}" class="button">📍 Track Live Delivery</a>
      </div>
    </div>
    <div class="footer">
      Unthink Logistics Engine • Real-Time Automated Notifications
    </div>
  </div>
</body>
</html>
`;
  }

  /**
   * Dispatches order status email (via Resend) and SMS (via Mock provider)
   */
  static async sendOrderStatusNotification(
    order: any,
    status: OrderStatus,
    customMessage?: string
  ) {
    const recipientEmail = order.customer?.email;
    const recipientPhone = order.customer?.phone || '+919876543210';
    const subject = this.getSubject(status, order.trackingNumber);
    const html = this.getHtmlTemplate(order, status, customMessage);
    const text = `${subject}\n\n${customMessage || `Your order #${order.trackingNumber} status is now ${status}.`}\nTrack here: http://localhost:5173/track/${order.trackingNumber}`;

    // 1. Send / Log Email Notification via Resend (Required Email Provider)
    let emailStatus = 'SENT';
    let providerResponse = 'Resend / Mock Email Sent Successfully';

    if (resendClient && recipientEmail) {
      try {
        const response = await resendClient.emails.send({
          from: fromEmail,
          to: recipientEmail,
          subject,
          html,
        });
        providerResponse = JSON.stringify(response);
      } catch (err: any) {
        emailStatus = 'FAILED';
        providerResponse = err.message || 'Resend error';
        console.warn('[NotificationService] Resend email warning:', err.message);
      }
    } else {
      console.log(`[NotificationService:EMAIL] Resend Mock Sent to ${recipientEmail}: "${subject}"`);
    }

    if (recipientEmail) {
      await prisma.notificationLog.create({
        data: {
          orderId: order.id,
          recipient: recipientEmail,
          channel: NotificationChannel.EMAIL,
          eventType: `ORDER_${status}`,
          subject,
          content: text,
          status: emailStatus,
          providerResponse,
        },
      });
    }

    // 2. Send / Log SMS Notification via Optional Mock Provider
    const smsContent = `[Unthink] Order #${order.trackingNumber}: Status changed to ${status}. ${customMessage ? `Note: ${customMessage} ` : ''}Track: http://localhost:5173/track/${order.trackingNumber}`;
    console.log(`[NotificationService:SMS] Mock SMS Adapter Sent to ${recipientPhone}: "${smsContent}"`);

    await prisma.notificationLog.create({
      data: {
        orderId: order.id,
        recipient: recipientPhone,
        channel: NotificationChannel.SMS,
        eventType: `ORDER_${status}`,
        subject: `SMS Update for #${order.trackingNumber}`,
        content: smsContent,
        status: 'SENT',
        providerResponse: 'Mock SMS Provider Success',
      },
    });
  }
}
