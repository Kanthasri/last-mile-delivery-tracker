import { Router } from 'express';
import {
  RateCardController,
  upsertRateCardSchema,
  calculateQuoteSchema,
} from '../controllers/rateCard.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Role } from '@prisma/client';

const router = Router();

// Public / Authenticated rate preview quote calculation
router.post(
  '/quote',
  validateBody(calculateQuoteSchema),
  RateCardController.calculateQuote
);

// Read rate cards
router.get('/', RateCardController.getRateCards);
router.get('/:id', RateCardController.getRateCardById);

// Admin-only rate card update / creation
router.post(
  '/',
  authenticate,
  requireRole(Role.ADMIN),
  validateBody(upsertRateCardSchema),
  RateCardController.upsertRateCard
);

export default router;
