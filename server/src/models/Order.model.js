import mongoose from 'mongoose';

const { Schema } = mongoose;

const orderItemSchema = new Schema(
  {
    listingId: {
      type: Schema.Types.ObjectId,
      ref: 'Listing',
      required: true,
    },
    title: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: null },
  },
  { _id: false }
);

const sellerOrderSchema = new Schema({
  sellerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  campus: { type: String, required: true, trim: true, maxlength: 120 },
  meetupSpot: { type: String, required: true, trim: true, maxlength: 120 },
  items: { type: [orderItemSchema], required: true, validate: (items) => items.length > 0 },
  status: {
    type: String,
    enum: ['awaiting_meetup', 'completing', 'completed', 'cancelled'],
    default: 'awaiting_meetup',
  },
});

const orderSchema = new Schema(
  {
    buyerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sellerOrders: {
      type: [sellerOrderSchema],
      required: true,
      validate: (sellerOrders) => sellerOrders.length > 0,
    },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: ['cash', 'payhere'], required: true },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'pending', 'paid', 'failed', 'cancelled', 'charged_back'],
      required: true,
    },
    status: {
      type: String,
      enum: [
        'pending_payment',
        'awaiting_meetup',
        'completed',
        'cancelled',
        'partially_cancelled',
        'payment_failed',
        'payment_issue',
      ],
      required: true,
    },
    paymentId: { type: String, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ 'sellerOrders.sellerId': 1, createdAt: -1 });
orderSchema.index({ status: 1, expiresAt: 1 });

export default mongoose.model('Order', orderSchema);
