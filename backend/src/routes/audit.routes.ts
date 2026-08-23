import { Router } from 'express';
import { AuditController } from '../controllers/audit.controller';
import { authenticate, requireRole } from '../middleware/auth';
import { Role } from '@prisma/client';

const router = Router();

router.get('/', authenticate, requireRole(Role.ADMIN), AuditController.getLogs);

export default router;
