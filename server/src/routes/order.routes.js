import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';
import { requireAuth, requireApproved } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  completeSellerOrderSchema,
  createOrderSchema,
  orderIdSchema,
} from '../middleware/order.schema.js';

const router = Router();

router.get('/payment-options', orderController.getPaymentOptions);
router.get('/mine', requireAuth, orderController.getMyOrders);
router.get('/sales', requireAuth, orderController.getSalesOrders);
router.post(
  '/',
  requireAuth,
  requireApproved,
  validateRequest(createOrderSchema),
  orderController.createOrder
);
router.get('/:id', requireAuth, validateRequest(orderIdSchema), orderController.getOrderById);
router.post(
  '/:id/cancel',
  requireAuth,
  validateRequest(orderIdSchema),
  orderController.cancelOrder
);
router.post(
  '/:id/seller-orders/:sellerOrderId/complete',
  requireAuth,
  validateRequest(completeSellerOrderSchema),
  orderController.completeSellerOrder
);
router.post(
  '/:id/seller-orders/:sellerOrderId/cancel',
  requireAuth,
  validateRequest(completeSellerOrderSchema),
  orderController.cancelSellerOrder
);

export default router;
