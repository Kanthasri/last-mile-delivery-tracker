import { Router } from 'express';
import {
  OrderController,
  createOrderSchema,
  quoteSchema,
  updateStatusSchema,
  adminOverrideSchema,
  rescheduleSchema,
  manualAssignSchema,
} from '../controllers/order.controller';
import { authenticate, requireRole } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { Role } from '@prisma/client';

const router = Router();

// Quote Endpoint (POST /api/orders/quote)
router.post(
  '/quote',
  validateBody(quoteSchema),
  OrderController.calculateQuote
);

// Create order (Customer or Admin)
router.post(
  '/',
  authenticate,
  validateBody(createOrderSchema),
  OrderController.createOrder
);

// Get orders list (Role-filtered)
router.get('/', authenticate, OrderController.getOrders);

// Public / Authenticated tracking endpoint
router.get('/:identifier', OrderController.getOrderByIdOrTracking);

// Update status (Agent or Admin)
router.patch(
  '/:id/status',
  authenticate,
  validateBody(updateStatusSchema),
  OrderController.updateOrderStatus
);

// Admin Override Status (Admin)
router.post(
  '/:id/admin-override',
  authenticate,
  requireRole(Role.ADMIN),
  validateBody(adminOverrideSchema),
  OrderController.adminOverride
);

// Auto-assign nearest available agent (Admin)
router.post(
  '/:id/auto-assign',
  authenticate,
  requireRole(Role.ADMIN),
  OrderController.autoAssign
);

// Manually assign agent (Admin)
router.post(
  '/:id/assign',
  authenticate,
  requireRole(Role.ADMIN),
  validateBody(manualAssignSchema),
  OrderController.manualAssign
);

// Reschedule failed order (Customer or Admin)
router.post(
  '/:id/reschedule',
  authenticate,
  validateBody(rescheduleSchema),
  OrderController.rescheduleOrder
);

export default router;
