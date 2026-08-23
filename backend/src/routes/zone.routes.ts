import { Router } from 'express';
import { ZoneController, createZoneSchema, addAreaSchema } from '../controllers/zone.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Role } from '@prisma/client';

const router = Router();

// Public / Authenticated read
router.get('/', ZoneController.getZones);
router.get('/:id', ZoneController.getZoneById);

// Admin-only management
router.post(
  '/',
  authenticate,
  requireRole(Role.ADMIN),
  validateBody(createZoneSchema),
  ZoneController.createZone
);

router.put(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN),
  ZoneController.updateZone
);

router.delete(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN),
  ZoneController.deleteZone
);

router.post(
  '/:id/areas',
  authenticate,
  requireRole(Role.ADMIN),
  validateBody(addAreaSchema),
  ZoneController.addAreaToZone
);

router.delete(
  '/:id/areas/:areaId',
  authenticate,
  requireRole(Role.ADMIN),
  ZoneController.removeArea
);

export default router;
