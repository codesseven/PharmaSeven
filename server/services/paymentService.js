// PHARMA SEVEN - Enterprise Payment & Webhook Verification Service
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import crypto from 'crypto';

const WEBHOOK_SECRET = process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET || 'CODESSEVEN_GATEWAY_WEBHOOK_SECRET_4492';

/**
 * Sign webhook payload (used to simulate gateway signatures or verify real gateways like Razorpay/Cashfree)
 */
export function signWebhookPayload(rawBody) {
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');
}

/**
 * Strictly verify incoming webhook signature
 * Protects against spoofed frontend activations
 */
export function verifyWebhookSignature(rawBody, incomingSignature) {
  if (!rawBody || !incomingSignature) return false;
  const expectedSignature = signWebhookPayload(rawBody);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, 'utf8'),
      Buffer.from(incomingSignature, 'utf8')
    );
  } catch {
    return false;
  }
}

/**
 * Create a new payment order record
 */
export function createPaymentOrder({
  tenantId,
  subscriptionId,
  planId,
  amount,
  paymentMode = 'UPI',
  currency = 'INR'
}) {
  const orderId = `ORD-PS-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const paymentRef = `PAY-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  return {
    id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    paymentReference: paymentRef,
    gatewayOrderId: orderId,
    tenantId,
    subscriptionId,
    planId,
    amount: Number(amount),
    currency,
    paymentMode, // UPI, CARD, NET_BANKING, OFFLINE_NEFT, OFFLINE_CASH, OFFLINE_CHEQUE
    paymentStatus: 'PENDING',
    createdAt: new Date().toISOString()
  };
}
