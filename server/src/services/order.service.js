import crypto from 'crypto';
import { ENV } from '../config/env.js';
import { Listing, Order } from '../models/index.js';

const md5 = (value) => crypto.createHash('md5').update(value, 'utf8').digest('hex').toUpperCase();

export const isPayHereConfigured = () => {
  try {
    const apiUrl = new URL(ENV.API_URL);
    const clientUrl = new URL(ENV.CLIENT_URL);
    const publicNotifyUrl =
      apiUrl.protocol === 'https:' && !['localhost', '127.0.0.1', '::1'].includes(apiUrl.hostname);
    const secureClientUrl = ENV.NODE_ENV !== 'production' || clientUrl.protocol === 'https:';
    return Boolean(
      ENV.PAYHERE_MERCHANT_ID && ENV.PAYHERE_MERCHANT_SECRET && publicNotifyUrl && secureClientUrl
    );
  } catch {
    return false;
  }
};

export const releaseOrderReservations = async (orderId) =>
  Listing.updateMany(
    { reservationId: orderId, status: 'reserved' },
    { $set: { status: 'active', reservationId: null } }
  );

export const expirePendingOrders = async () => {
  const expiredOrders = await Order.find({
    status: 'pending_payment',
    expiresAt: { $lte: new Date() },
  })
    .select('_id')
    .lean();

  for (const { _id } of expiredOrders) {
    const expired = await Order.updateOne(
      { _id, status: 'pending_payment', expiresAt: { $lte: new Date() } },
      {
        $set: {
          status: 'payment_failed',
          paymentStatus: 'failed',
          'sellerOrders.$[].status': 'cancelled',
        },
        $unset: { expiresAt: 1 },
      }
    );
    if (expired.modifiedCount) {
      await releaseOrderReservations(_id);
    }
  }
};

export const createPayHereHash = ({ merchantId, orderId, amount, currency, merchantSecret }) =>
  md5(`${merchantId}${orderId}${Number(amount).toFixed(2)}${currency}${md5(merchantSecret)}`);

export const verifyPayHereNotification = (body) => {
  if (!isPayHereConfigured() || body.merchant_id !== ENV.PAYHERE_MERCHANT_ID) {
    return false;
  }
  if (
    typeof body.order_id !== 'string' ||
    !/^[0-9a-f]{24}$/i.test(body.order_id) ||
    typeof body.payhere_amount !== 'string' ||
    typeof body.payhere_currency !== 'string' ||
    typeof body.status_code !== 'string' ||
    typeof body.md5sig !== 'string' ||
    !/^[0-9a-f]{32}$/i.test(body.md5sig)
  ) {
    return false;
  }

  const expected = md5(
    `${body.merchant_id}${body.order_id}${body.payhere_amount}${body.payhere_currency}${body.status_code}${md5(ENV.PAYHERE_MERCHANT_SECRET)}`
  );
  const receivedBytes = Buffer.from(body.md5sig.toUpperCase(), 'ascii');
  const expectedBytes = Buffer.from(expected, 'ascii');
  return (
    receivedBytes.length === expectedBytes.length &&
    crypto.timingSafeEqual(receivedBytes, expectedBytes)
  );
};

export const createPayHereFields = ({ order, user, contact }) => {
  const fullName = user.fullName.trim().split(/\s+/);
  const firstName = fullName.shift() || 'Student';
  const lastName = fullName.join(' ') || firstName;
  const apiUrl = ENV.API_URL.replace(/\/+$/, '');
  const clientUrl = ENV.CLIENT_URL.replace(/\/+$/, '');
  const checkoutUrl = ENV.PAYHERE_SANDBOX
    ? 'https://sandbox.payhere.lk/pay/checkout'
    : 'https://www.payhere.lk/pay/checkout';
  const amount = Number(order.totalAmount).toFixed(2);

  return {
    action: checkoutUrl,
    fields: {
      merchant_id: ENV.PAYHERE_MERCHANT_ID,
      return_url: `${clientUrl}/orders/${order._id}?payment=return`,
      cancel_url: `${clientUrl}/orders/${order._id}?payment=cancelled`,
      notify_url: `${apiUrl}/api/payments/payhere/notify`,
      first_name: firstName,
      last_name: lastName,
      email: user.email,
      phone: contact.phone,
      address: contact.address,
      city: contact.city,
      country: 'Sri Lanka',
      order_id: order._id.toString(),
      items: `UniMart campus order ${order._id}`,
      currency: 'LKR',
      amount,
      hash: createPayHereHash({
        merchantId: ENV.PAYHERE_MERCHANT_ID,
        orderId: order._id.toString(),
        amount,
        currency: 'LKR',
        merchantSecret: ENV.PAYHERE_MERCHANT_SECRET,
      }),
    },
  };
};
