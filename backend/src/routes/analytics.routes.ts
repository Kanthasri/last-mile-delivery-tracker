import { Router } from 'express';
import { AnalyticsController } from '../controllers/analytics.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { Role } from '@prisma/client';

const router = Router();

router.get(
  '/dashboard',
  authenticate,
  requireRole(Role.ADMIN),
  AnalyticsController.getDashboardStats
);

export default router;
