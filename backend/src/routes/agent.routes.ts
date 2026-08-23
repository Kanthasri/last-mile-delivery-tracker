import { Router } from 'express';
import {
  AgentController,
  updateLocationSchema,
  updateAgentStatusSchema,
} from '../controllers/agent.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Role } from '@prisma/client';

const router = Router();

// Get agents list (Admin only)
router.get('/', authenticate, requireRole(Role.ADMIN), AgentController.getAgents);

// Update agent GPS location (Agent only)
router.post(
  '/location',
  authenticate,
  requireRole(Role.AGENT),
  validateBody(updateLocationSchema),
  AgentController.updateLocation
);

// Update agent availability / profile (Agent or Admin)
router.patch(
  '/:id/status',
  authenticate,
  validateBody(updateAgentStatusSchema),
  AgentController.updateAgentStatus
);

export default router;
