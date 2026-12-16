import crypto from 'crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { ENV } from '../config/env.js';
import { Category, Listing, Order } from '../models/index.js';
import { setupTestDB, teardownTestDB, clearCollections } from './helpers/testDB.js';

vi.mock('../services/email.service.js', () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue({ messageId: 'test-verify' }),
  sendNotificationEmail: vi.fn().mockResolvedValue({ messageId: 'test-notification' }),
}));

describe('Campus cart orders', () => {
  let buyerToken;
  let buyerId;
  let sellerToken;
  let secondSellerToken;
  let secondSellerId;
  let sellerId;
  let categoryId;
  let firstListing;
  let secondListing;

  beforeAll(async () => setupTestDB());
  afterAll(async () => teardownTestDB());

  beforeEach(async () => {
    await clearCollections();
    categoryId = (
      await Category.create({
        name: 'Academic Gear',
        slug: 'academic-gear',
        icon: 'school',
        isActive: true,
      })
    )._id;

    const sellerResponse = await request(app).post('/api/auth/register').send({
      fullName: 'Seller Student',
      email: 'seller@sci.cmb.ac.lk',
      password: 'Password123!',
      campus: 'University of Colombo',
    });
    sellerToken = sellerResponse.headers['set-cookie'][0].split(';')[0].replace('token=', '');
    sellerId = sellerResponse.body.data.user._id;

    const secondSellerResponse = await request(app).post('/api/auth/register').send({
      fullName: 'Second Seller',
      email: 'seller@eng.mrt.ac.lk',
      password: 'Password123!',
      campus: 'University of Moratuwa',
    });
    secondSellerId = secondSellerResponse.body.data.user._id;
    secondSellerToken = secondSellerResponse.headers['set-cookie'][0]
      .split(';')[0]
      .replace('token=', '');

    const buyerResponse = await request(app).post('/api/auth/register').send({
      fullName: 'Buyer Student',
      email: 'buyer@eng.mrt.ac.lk',
      password: 'Password123!',
      campus: 'University of Moratuwa',
    });
    buyerToken = buyerResponse.headers['set-cookie'][0].split(';')[0].replace('token=', '');
    buyerId = buyerResponse.body.data.user._id;
    firstListing = await Listing.create({
      sellerId,
      title: 'Used Textbook One',
      description: 'A textbook in good condition for campus classes.',
      categoryId,
      listingType: 'sale',
      price: 1000,
      priceMode: 'fixed',
      condition: 'used-good',
      campus: 'University of Colombo',
      meetupSpots: ['Main Library Lobby', 'Science Canteen'],
      status: 'active',
    });
    secondListing = await Listing.create({
      sellerId: secondSellerId,
      title: 'Used Textbook Two',
      description: 'Another textbook in good condition for campus classes.',
      categoryId,
      listingType: 'sale',
      price: 250,
      priceMode: 'fixed',
      condition: 'used-good',
      campus: 'University of Moratuwa',
      meetupSpots: ['Main Library Entrance'],
      status: 'active',
    });
  });

  it('creates a seller-and-meetup grouped cash order and reserves the listings', async () => {
    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        paymentMethod: 'cash',
        items: [
          { listingId: firstListing._id.toString(), meetupSpot: 'Main Library Lobby' },
          { listingId: secondListing._id.toString(), meetupSpot: 'Main Library Entrance' },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body.data.order.totalAmount).toBe(1250);
    expect(response.body.data.order.sellerOrders).toHaveLength(2);
    expect(response.body.data.order.sellerOrders.map((entry) => entry.items.length)).toEqual([
      1, 1,
    ]);
    expect((await Listing.findById(firstListing._id)).status).toBe('reserved');

    const duplicateBuyer = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        paymentMethod: 'cash',
        items: [{ listingId: firstListing._id.toString(), meetupSpot: 'Main Library Lobby' }],
      });
    expect(duplicateBuyer.status).toBe(409);
  });

  it('rejects a meetup location not offered for the listing and leaves it active', async () => {
    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        paymentMethod: 'cash',
        items: [{ listingId: firstListing._id.toString(), meetupSpot: 'Private address' }],
      });

    expect(response.status).toBe(400);
    expect((await Listing.findById(firstListing._id)).status).toBe('active');
  });

  it('prevents listing owners from changing or deleting items reserved by an order', async () => {
    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        paymentMethod: 'cash',
        items: [{ listingId: firstListing._id.toString(), meetupSpot: 'Main Library Lobby' }],
      });

    const statusChange = await request(app)
      .patch(`/api/listings/${firstListing._id}/status`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ status: 'active' });
    const deletion = await request(app)
      .delete(`/api/listings/${firstListing._id}`)
      .set('Authorization', `Bearer ${sellerToken}`);

    expect(statusChange.status).toBe(409);
    expect(deletion.status).toBe(409);
  });

  it('lets a seller cancel only their cash meetup and releases only their listing', async () => {
    const placed = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        paymentMethod: 'cash',
        items: [
          { listingId: firstListing._id.toString(), meetupSpot: 'Main Library Lobby' },
          { listingId: secondListing._id.toString(), meetupSpot: 'Main Library Entrance' },
        ],
      });
    const sellerOrder = placed.body.data.order.sellerOrders.find(
      (entry) => entry.sellerId._id === secondSellerId
    );

    const cancelled = await request(app)
      .post(`/api/orders/${placed.body.data.order._id}/seller-orders/${sellerOrder._id}/cancel`)
      .set('Authorization', `Bearer ${secondSellerToken}`);

    expect(cancelled.status).toBe(200);
    expect((await Listing.findById(secondListing._id)).status).toBe('active');
    expect((await Listing.findById(firstListing._id)).status).toBe('reserved');
  });

  it('allows the seller to confirm a cash meetup and marks items sold', async () => {
    const placed = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        paymentMethod: 'cash',
        items: [{ listingId: firstListing._id.toString(), meetupSpot: 'Main Library Lobby' }],
      });
    const sellerOrderId = placed.body.data.order.sellerOrders[0]._id;

    const completed = await request(app)
      .post(`/api/orders/${placed.body.data.order._id}/seller-orders/${sellerOrderId}/complete`)
      .set('Authorization', `Bearer ${sellerToken}`);

    expect(completed.status).toBe(200);
    expect((await Listing.findById(firstListing._id)).status).toBe('sold');
    expect(completed.body.data.order.sellerOrders[0].status).toBe('completed');
  });

  it('cancels a cash order and releases its reserved listings', async () => {
    const placed = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        paymentMethod: 'cash',
        items: [{ listingId: firstListing._id.toString(), meetupSpot: 'Main Library Lobby' }],
      });

    const cancelled = await request(app)
      .post(`/api/orders/${placed.body.data.order._id}/cancel`)
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(cancelled.status).toBe(200);
    expect((await Listing.findById(firstListing._id)).status).toBe('active');
  });

  it('expires abandoned PayHere reservations and releases their listings', async () => {
    const order = await Order.create({
      buyerId,
      sellerOrders: [
        {
          sellerId,
          campus: 'University of Colombo',
          meetupSpot: 'Main Library Lobby',
          items: [
            { listingId: firstListing._id, title: firstListing.title, price: firstListing.price },
          ],
        },
      ],
      totalAmount: firstListing.price,
      paymentMethod: 'payhere',
      paymentStatus: 'pending',
      status: 'pending_payment',
      expiresAt: new Date(Date.now() - 1000),
    });
    await Listing.updateOne(
      { _id: firstListing._id },
      { $set: { status: 'reserved', reservationId: order._id } }
    );

    const response = await request(app)
      .get('/api/orders/mine')
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.orders[0].status).toBe('payment_failed');
    expect(response.body.data.orders[0].sellerOrders[0].status).toBe('cancelled');
    expect((await Listing.findById(firstListing._id)).status).toBe('active');
  });

  it('verifies PayHere callbacks before marking an online order paid', async () => {
    const originalConfig = {
      id: ENV.PAYHERE_MERCHANT_ID,
      secret: ENV.PAYHERE_MERCHANT_SECRET,
      apiUrl: ENV.API_URL,
    };
    ENV.PAYHERE_MERCHANT_ID = '1234567';
    ENV.PAYHERE_MERCHANT_SECRET = 'test-secret';
    ENV.API_URL = 'https://api.example.test';

    try {
      const placed = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          paymentMethod: 'payhere',
          items: [{ listingId: firstListing._id.toString(), meetupSpot: 'Main Library Lobby' }],
          contact: { phone: '0771234567', address: 'Campus Road', city: 'Colombo' },
        });

      expect(placed.status).toBe(201);
      expect(placed.body.data.payment.action).toContain('sandbox.payhere.lk');
      expect(JSON.stringify(placed.body)).not.toContain('test-secret');

      const callback = {
        merchant_id: '1234567',
        order_id: placed.body.data.order._id,
        payment_id: 'payhere-test-payment',
        payhere_amount: '1000.00',
        payhere_currency: 'LKR',
        status_code: '2',
      };
      callback.md5sig = crypto
        .createHash('md5')
        .update(
          `${callback.merchant_id}${callback.order_id}${callback.payhere_amount}${callback.payhere_currency}${callback.status_code}${crypto.createHash('md5').update('test-secret').digest('hex').toUpperCase()}`
        )
        .digest('hex')
        .toUpperCase();

      const invalid = await request(app)
        .post('/api/payments/payhere/notify')
        .type('form')
        .send({ ...callback, md5sig: '0'.repeat(32) });
      expect(invalid.status).toBe(400);

      const notified = await request(app)
        .post('/api/payments/payhere/notify')
        .type('form')
        .send(callback);
      expect(notified.status).toBe(200);
      const updated = await request(app)
        .get(`/api/orders/${callback.order_id}`)
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(updated.body.data.order.paymentStatus).toBe('paid');
      expect(updated.body.data.order.status).toBe('awaiting_meetup');
    } finally {
      ENV.PAYHERE_MERCHANT_ID = originalConfig.id;
      ENV.PAYHERE_MERCHANT_SECRET = originalConfig.secret;
      ENV.API_URL = originalConfig.apiUrl;
    }
  });
});
