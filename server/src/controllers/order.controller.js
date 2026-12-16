import mongoose from 'mongoose';
import { Listing, Order } from '../models/index.js';
import { ENV } from '../config/env.js';
import {
  createPayHereFields,
  expirePendingOrders,
  isPayHereConfigured,
  releaseOrderReservations,
  verifyPayHereNotification,
} from '../services/order.service.js';

const orderPopulate = [
  { path: 'buyerId', select: 'fullName campus' },
  { path: 'sellerOrders.sellerId', select: 'fullName campus' },
];

const currentUserId = (user) => user._id.toString();

function visibleSellerOrders(order, userId) {
  const result = order.toObject ? order.toObject() : order;
  result.sellerOrders = result.sellerOrders.filter(
    (sellerOrder) =>
      sellerOrder.sellerId?._id?.toString() === userId ||
      sellerOrder.sellerId?.toString() === userId
  );
  result.totalAmount = result.sellerOrders.reduce(
    (total, sellerOrder) =>
      total + sellerOrder.items.reduce((subtotal, item) => subtotal + item.price, 0),
    0
  );
  return result;
}

export const getPaymentOptions = (req, res) => {
  res.status(200).json({
    success: true,
    data: { payhereAvailable: isPayHereConfigured(), payhereSandbox: ENV.PAYHERE_SANDBOX },
  });
};

export const createOrder = async (req, res, next) => {
  let order;
  try {
    if (req.body.paymentMethod === 'payhere' && !isPayHereConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Online payment is not configured. Please choose cash at a campus meetup.',
      });
    }

    await expirePendingOrders();
    const requestedItems = req.body.items.map((item) => ({
      ...item,
      listingId: item.listingId.toLowerCase(),
    }));
    const requestedIds = requestedItems.map((item) => item.listingId);
    if (new Set(requestedIds).size !== requestedIds.length) {
      return res
        .status(400)
        .json({ success: false, message: 'Each listing can only appear once in the cart.' });
    }

    const listings = await Listing.find({ _id: { $in: requestedIds } }).lean();
    if (listings.length !== requestedIds.length) {
      return res
        .status(409)
        .json({ success: false, message: 'One or more cart listings no longer exist.' });
    }

    const listingsById = new Map(listings.map((listing) => [listing._id.toString(), listing]));
    const buyerId = currentUserId(req.user);
    const groups = new Map();
    let totalCents = 0;

    for (const item of requestedItems) {
      const listing = listingsById.get(item.listingId);
      if (listing.status !== 'active') {
        return res.status(409).json({
          success: false,
          message: `"${listing.title}" is no longer available.`,
        });
      }
      if (listing.sellerId.toString() === buyerId) {
        return res
          .status(400)
          .json({ success: false, message: 'You cannot buy your own listing.' });
      }
      if (listing.listingType !== 'sale' || listing.priceMode !== 'fixed' || listing.price <= 0) {
        return res.status(400).json({
          success: false,
          message: `"${listing.title}" is not a fixed-price sale listing.`,
        });
      }
      if (!listing.meetupSpots.includes(item.meetupSpot)) {
        return res.status(400).json({
          success: false,
          message: `Choose a campus meetup spot offered for "${listing.title}".`,
        });
      }

      const itemPrice = Math.round(listing.price * 100) / 100;
      totalCents += Math.round(itemPrice * 100);
      const groupKey = `${listing.sellerId.toString()}:${listing.campus}:${item.meetupSpot}`;
      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          sellerId: listing.sellerId,
          campus: listing.campus,
          meetupSpot: item.meetupSpot,
          items: [],
        });
      }
      groups.get(groupKey).items.push({
        listingId: listing._id,
        title: listing.title,
        price: itemPrice,
        imageUrl: listing.images?.[0]?.url || null,
      });
    }

    if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
      return res.status(400).json({ success: false, message: 'The cart total is invalid.' });
    }

    order = await Order.create({
      buyerId: req.user._id,
      sellerOrders: Array.from(groups.values()),
      totalAmount: totalCents / 100,
      paymentMethod: req.body.paymentMethod,
      paymentStatus: req.body.paymentMethod === 'cash' ? 'unpaid' : 'pending',
      status: req.body.paymentMethod === 'cash' ? 'awaiting_meetup' : 'pending_payment',
      expiresAt:
        req.body.paymentMethod === 'payhere' ? new Date(Date.now() + 20 * 60 * 1000) : null,
    });

    for (const listingId of requestedIds) {
      const reserved = await Listing.updateOne(
        { _id: listingId, status: 'active' },
        { $set: { status: 'reserved', reservationId: order._id } }
      );
      if (reserved.modifiedCount !== 1) {
        const conflict = new Error(
          'A cart item was just reserved by someone else. Refresh your cart and try again.'
        );
        conflict.statusCode = 409;
        throw conflict;
      }
    }

    const populatedOrder = await Order.findById(order._id).populate(orderPopulate);
    if (req.body.paymentMethod === 'payhere') {
      return res.status(201).json({
        success: true,
        data: {
          order: populatedOrder,
          payment: createPayHereFields({
            order,
            user: req.user,
            contact: req.body.contact,
          }),
        },
      });
    }

    res.status(201).json({ success: true, data: { order: populatedOrder } });
  } catch (err) {
    if (order?._id) {
      try {
        await releaseOrderReservations(order._id);
        await Order.deleteOne({
          _id: order._id,
          status: { $in: ['pending_payment', 'awaiting_meetup'] },
        });
      } catch (cleanupError) {
        console.error(`[Orders] Failed to roll back order ${order._id}:`, cleanupError.message);
        return next(cleanupError);
      }
    }
    next(err);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    await expirePendingOrders();
    const orders = await Order.find({ buyerId: req.user._id })
      .sort({ createdAt: -1 })
      .populate(orderPopulate)
      .lean();
    res.status(200).json({ success: true, data: { orders } });
  } catch (err) {
    next(err);
  }
};

export const getSalesOrders = async (req, res, next) => {
  try {
    await expirePendingOrders();
    const orders = await Order.find({ 'sellerOrders.sellerId': req.user._id })
      .sort({ createdAt: -1 })
      .populate(orderPopulate)
      .lean();
    res.status(200).json({
      success: true,
      data: { orders: orders.map((order) => visibleSellerOrders(order, currentUserId(req.user))) },
    });
  } catch (err) {
    next(err);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    await expirePendingOrders();
    const order = await Order.findById(req.params.id).populate(orderPopulate);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const userId = currentUserId(req.user);
    const isBuyer = order.buyerId?._id?.toString() === userId;
    const isSeller = order.sellerOrders.some(
      (entry) => entry.sellerId?._id?.toString() === userId || entry.sellerId?.toString() === userId
    );
    if (!isBuyer && !isSeller) {
      return res
        .status(403)
        .json({ success: false, message: 'You do not have access to this order.' });
    }

    const result = isBuyer ? order : visibleSellerOrders(order, userId);
    res.status(200).json({ success: true, data: { order: result } });
  } catch (err) {
    next(err);
  }
};

export const cancelOrder = async (req, res, next) => {
  try {
    const cancelFilter = {
      _id: req.params.id,
      buyerId: req.user._id,
      $or: [{ status: 'pending_payment' }, { status: 'awaiting_meetup', paymentMethod: 'cash' }],
      sellerOrders: { $not: { $elemMatch: { status: { $in: ['completing', 'completed'] } } } },
    };
    const order = await Order.findOne(cancelFilter);
    if (!order) {
      return res.status(409).json({
        success: false,
        message: 'This order cannot be cancelled. Contact support if you need help.',
      });
    }

    const cancelled = await Order.findOneAndUpdate(
      cancelFilter,
      {
        $set: {
          status: 'cancelled',
          paymentStatus: order.paymentMethod === 'payhere' ? 'cancelled' : order.paymentStatus,
          'sellerOrders.$[].status': 'cancelled',
          expiresAt: null,
        },
      },
      { new: true }
    );
    if (!cancelled) {
      return res.status(409).json({
        success: false,
        message: 'A seller is completing this order. Refresh and try again.',
      });
    }
    await releaseOrderReservations(order._id);

    res
      .status(200)
      .json({ success: true, message: 'Order cancelled and reserved listings released.' });
  } catch (err) {
    next(err);
  }
};

export const cancelSellerOrder = async (req, res, next) => {
  const { id, sellerOrderId } = req.params;
  const sellerId = req.user._id;
  const sellerOrderIdObject = new mongoose.Types.ObjectId(sellerOrderId);
  const filter = {
    _id: id,
    status: 'awaiting_meetup',
    paymentMethod: 'cash',
    sellerOrders: {
      $elemMatch: {
        _id: sellerOrderIdObject,
        sellerId,
        status: 'awaiting_meetup',
      },
    },
  };

  try {
    const order = await Order.findOne(filter);
    if (!order) {
      return res.status(409).json({
        success: false,
        message: 'Only an uncompleted cash meetup can be cancelled by its seller.',
      });
    }

    const sellerOrder = order.sellerOrders.id(sellerOrderId);
    const cancelled = await Order.updateOne(filter, {
      $set: { 'sellerOrders.$.status': 'cancelled' },
    });
    if (cancelled.modifiedCount !== 1) {
      return res
        .status(409)
        .json({ success: false, message: 'This meetup has already changed status.' });
    }

    const listingIds = sellerOrder.items.map((item) => item.listingId);
    await Listing.updateMany(
      { _id: { $in: listingIds }, status: 'reserved', reservationId: order._id },
      { $set: { status: 'active', reservationId: null } }
    );

    const updated = await Order.findById(order._id);
    const hasOpenMeetups = updated.sellerOrders.some((entry) =>
      ['awaiting_meetup', 'completing'].includes(entry.status)
    );
    if (!hasOpenMeetups) {
      const allCancelled = updated.sellerOrders.every((entry) => entry.status === 'cancelled');
      const allCompleted = updated.sellerOrders.every((entry) => entry.status === 'completed');
      await Order.updateOne(
        { _id: order._id, status: 'awaiting_meetup' },
        {
          $set: {
            status: allCancelled ? 'cancelled' : allCompleted ? 'completed' : 'partially_cancelled',
          },
        }
      );
    }

    res.status(200).json({ success: true, message: 'Meetup cancelled and its listings released.' });
  } catch (err) {
    next(err);
  }
};

export const completeSellerOrder = async (req, res, next) => {
  const { id, sellerOrderId } = req.params;
  const sellerId = req.user._id;
  let sellerListingIds = [];
  let order;

  try {
    order = await Order.findOne({
      _id: id,
      sellerOrders: {
        $elemMatch: {
          _id: new mongoose.Types.ObjectId(sellerOrderId),
          sellerId,
          status: { $in: ['awaiting_meetup', 'completing'] },
        },
      },
      status: 'awaiting_meetup',
      $or: [{ paymentMethod: 'cash' }, { paymentStatus: 'paid' }],
    });
    if (!order) {
      return res.status(409).json({
        success: false,
        message: 'This seller order is not ready to complete.',
      });
    }

    const locked = await Order.updateOne(
      {
        _id: order._id,
        status: 'awaiting_meetup',
        sellerOrders: {
          $elemMatch: {
            _id: new mongoose.Types.ObjectId(sellerOrderId),
            sellerId,
            status: 'awaiting_meetup',
          },
        },
      },
      { $set: { 'sellerOrders.$.status': 'completing' } }
    );
    if (locked.modifiedCount !== 1) {
      const completing = await Order.exists({
        _id: order._id,
        status: 'awaiting_meetup',
        sellerOrders: {
          $elemMatch: {
            _id: new mongoose.Types.ObjectId(sellerOrderId),
            sellerId,
            status: 'completing',
          },
        },
      });
      if (!completing) {
        return res
          .status(409)
          .json({ success: false, message: 'This seller order is already being completed.' });
      }
    }

    const sellerOrder = order.sellerOrders.id(sellerOrderId);
    sellerListingIds = sellerOrder.items.map((item) => item.listingId);
    for (const item of sellerOrder.items) {
      const sold = await Listing.updateOne(
        { _id: item.listingId, status: 'reserved', reservationId: order._id },
        { $set: { status: 'sold', reservationId: null } }
      );
      if (sold.modifiedCount !== 1) {
        const alreadySold = await Listing.exists({
          _id: item.listingId,
          status: 'sold',
          reservationId: null,
        });
        if (!alreadySold) {
          const conflict = new Error(
            'A reserved listing could not be completed. Please contact support.'
          );
          conflict.statusCode = 409;
          throw conflict;
        }
      }
    }

    await Order.updateOne(
      {
        _id: order._id,
        status: 'awaiting_meetup',
        'sellerOrders._id': new mongoose.Types.ObjectId(sellerOrderId),
        'sellerOrders.status': 'completing',
      },
      { $set: { 'sellerOrders.$.status': 'completed' } }
    );
    const updatedOrder = await Order.findById(order._id);
    const hasOpenMeetups = updatedOrder.sellerOrders.some((entry) =>
      ['awaiting_meetup', 'completing'].includes(entry.status)
    );
    if (!hasOpenMeetups) {
      const allCompleted = updatedOrder.sellerOrders.every((entry) => entry.status === 'completed');
      const allCancelled = updatedOrder.sellerOrders.every((entry) => entry.status === 'cancelled');
      await Order.updateOne(
        { _id: order._id, status: 'awaiting_meetup' },
        {
          $set: {
            status: allCompleted ? 'completed' : allCancelled ? 'cancelled' : 'partially_cancelled',
          },
        }
      );
    }

    const updated = await Order.findById(order._id).populate(orderPopulate);
    res
      .status(200)
      .json({
        success: true,
        data: { order: visibleSellerOrders(updated, currentUserId(req.user)) },
      });
  } catch (err) {
    if (sellerListingIds.length > 0 && order?._id) {
      await Listing.updateMany(
        { _id: { $in: sellerListingIds }, status: 'sold', reservationId: null },
        { $set: { status: 'reserved', reservationId: order._id } }
      );
    }
    if (order?._id) {
      await Order.updateOne(
        {
          _id: order._id,
          'sellerOrders._id': new mongoose.Types.ObjectId(sellerOrderId),
          'sellerOrders.status': 'completing',
        },
        { $set: { 'sellerOrders.$.status': 'awaiting_meetup' } }
      );
    }
    next(err);
  }
};

export const payHereNotification = async (req, res, next) => {
  try {
    if (!verifyPayHereNotification(req.body)) {
      return res.status(400).send('Invalid payment notification');
    }

    const order = await Order.findById(req.body.order_id);
    if (!order || order.paymentMethod !== 'payhere') {
      return res.status(404).send('Order not found');
    }

    const receivedAmount = Number(req.body.payhere_amount);
    if (
      req.body.payhere_currency !== 'LKR' ||
      !Number.isFinite(receivedAmount) ||
      receivedAmount.toFixed(2) !== order.totalAmount.toFixed(2)
    ) {
      return res.status(400).send('Payment amount or currency mismatch');
    }

    if (req.body.status_code === '2') {
      if (order.status === 'pending_payment') {
        const reservedCount = await Listing.countDocuments({
          reservationId: order._id,
          status: 'reserved',
        });
        const itemCount = order.sellerOrders.reduce(
          (count, entry) => count + entry.items.length,
          0
        );
        order.paymentId = req.body.payment_id || null;
        order.paymentStatus = 'paid';
        order.status = reservedCount === itemCount ? 'awaiting_meetup' : 'payment_issue';
        if (order.status === 'payment_issue') {
          order.sellerOrders.forEach((sellerOrder) => {
            if (sellerOrder.status !== 'completed') sellerOrder.status = 'cancelled';
          });
        }
        order.expiresAt = null;
        await order.save();
        if (order.status === 'payment_issue') {
          await releaseOrderReservations(order._id);
        }
      } else if (['payment_failed', 'cancelled'].includes(order.status)) {
        order.paymentId = req.body.payment_id || null;
        order.paymentStatus = 'paid';
        order.status = 'payment_issue';
        order.expiresAt = null;
        await order.save();
      }
    } else if (req.body.status_code === '-3') {
      order.paymentStatus = 'charged_back';
      order.status = 'payment_issue';
      order.sellerOrders.forEach((sellerOrder) => {
        if (sellerOrder.status !== 'completed') sellerOrder.status = 'cancelled';
      });
      order.expiresAt = null;
      await order.save();
      await releaseOrderReservations(order._id);
    } else if (['-1', '-2'].includes(req.body.status_code) && order.status === 'pending_payment') {
      order.paymentStatus = req.body.status_code === '-1' ? 'cancelled' : 'failed';
      order.status = req.body.status_code === '-1' ? 'cancelled' : 'payment_failed';
      order.sellerOrders.forEach((sellerOrder) => {
        sellerOrder.status = 'cancelled';
      });
      order.expiresAt = null;
      await order.save();
      await releaseOrderReservations(order._id);
    }

    res.sendStatus(200);
  } catch (err) {
    next(err);
  }
};
