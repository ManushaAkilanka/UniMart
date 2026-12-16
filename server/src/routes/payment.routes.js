import { Router } from 'express';
import { payHereNotification } from '../controllers/order.controller.js';

const router = Router();

router.post('/payhere/notify', payHereNotification);

export default router;
