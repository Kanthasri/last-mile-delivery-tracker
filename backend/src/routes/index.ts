import { Router } from 'express';
import authRoutes from './auth.routes';
import zoneRoutes from './zone.routes';
import rateCardRoutes from './rateCard.routes';
import orderRoutes from './order.routes';
import agentRoutes from './agent.routes';
import analyticsRoutes from './analytics.routes';
import auditRoutes from './audit.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/zones', zoneRoutes);
router.use('/rate-cards', rateCardRoutes);
router.use('/orders', orderRoutes);
router.use('/agents', agentRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/audit-logs', auditRoutes);

// Health check
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'Unthink Last-Mile Logistics API',
    uptime: process.uptime(),
  });
});

export default router;
