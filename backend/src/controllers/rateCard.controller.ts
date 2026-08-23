import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { OrderType, PaymentType } from '@prisma/client';
import { RateEngineService } from '../services/rateEngine.service';
import { AuditLogService } from '../services/audit.service';

export const calculateQuoteSchema = z.object({
  length: z.number().positive('Length must be greater than 0 cm'),
  breadth: z.number().positive('Breadth must be greater than 0 cm'),
  height: z.number().positive('Height must be greater than 0 cm'),
  actualWeight: z.number().positive('Actual weight must be greater than 0 kg'),
  orderType: z.nativeEnum(OrderType).default(OrderType.B2C),
  paymentType: z.nativeEnum(PaymentType).default(PaymentType.PREPAID),
  orderValue: z.number().nonnegative().default(0),
  pickupPincode: z.string().min(3, 'Pickup pincode is required'),
  pickupLat: z.number().optional(),
  pickupLng: z.number().optional(),
  dropPincode: z.string().min(3, 'Drop pincode is required'),
  dropLat: z.number().optional(),
  dropLng: z.number().optional(),
});

export const upsertRateCardSchema = z.object({
  pickupZoneId: z.string().min(1, 'Pickup Zone ID is required'),
  dropZoneId: z.string().min(1, 'Drop Zone ID is required'),
  orderType: z.nativeEnum(OrderType),
  baseWeightKg: z.number().positive('Base weight must be positive'),
  basePrice: z.number().nonnegative('Base price cannot be negative'),
  perKgPrice: z.number().nonnegative('Per-Kg price cannot be negative'),
  codFlatFee: z.number().nonnegative().default(0),
  codPercentage: z.number().nonnegative().default(0),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
});

export class RateCardController {
  static async getRateCards(req: Request, res: Response, next: NextFunction) {
    try {
      const rateCards = await prisma.rateCard.findMany({
        include: {
          pickupZone: true,
          dropZone: true,
        },
        orderBy: [{ pickupZoneId: 'asc' }, { dropZoneId: 'asc' }, { orderType: 'asc' }],
      });

      return res.status(200).json({
        success: true,
        data: { rateCards },
      });
    } catch (error) {
      next(error);
    }
  }

  static async getRateCardById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const rateCard = await prisma.rateCard.findUnique({
        where: { id },
        include: {
          pickupZone: true,
          dropZone: true,
        },
      });

      if (!rateCard) {
        return res.status(404).json({ success: false, message: 'Rate card not found' });
      }

      return res.status(200).json({
        success: true,
        data: { rateCard },
      });
    } catch (error) {
      next(error);
    }
  }

  static async upsertRateCard(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const body = upsertRateCardSchema.parse(req.body);

      const rateCard = await prisma.rateCard.upsert({
        where: {
          pickupZoneId_dropZoneId_orderType: {
            pickupZoneId: body.pickupZoneId,
            dropZoneId: body.dropZoneId,
            orderType: body.orderType,
          },
        },
        update: {
          baseWeightKg: body.baseWeightKg,
          basePrice: body.basePrice,
          perKgPrice: body.perKgPrice,
          codFlatFee: body.codFlatFee,
          codPercentage: body.codPercentage,
          description: body.description,
          isActive: body.isActive ?? true,
        },
        create: {
          pickupZoneId: body.pickupZoneId,
          dropZoneId: body.dropZoneId,
          orderType: body.orderType,
          baseWeightKg: body.baseWeightKg,
          basePrice: body.basePrice,
          perKgPrice: body.perKgPrice,
          codFlatFee: body.codFlatFee,
          codPercentage: body.codPercentage,
          description: body.description,
          isActive: body.isActive ?? true,
        },
        include: {
          pickupZone: true,
          dropZone: true,
        },
      });

      // Audit Log for Rate Card modification
      await AuditLogService.logAction({
        actorId: user.userId,
        action: 'RATE_CARD_SAVED',
        entityType: 'RATE_CARD',
        entityId: rateCard.id,
        reason: `Upserted rate card for ${rateCard.pickupZone.code} -> ${rateCard.dropZone.code} (${body.orderType})`,
        metadata: {
          pickupZone: rateCard.pickupZone.code,
          dropZone: rateCard.dropZone.code,
          orderType: body.orderType,
          basePrice: body.basePrice,
          perKgPrice: body.perKgPrice,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Rate card saved successfully',
        data: { rateCard },
      });
    } catch (error) {
      next(error);
    }
  }

  static async calculateQuote(req: Request, res: Response, next: NextFunction) {
    try {
      const quote = await RateEngineService.calculateQuote(req.body);
      return res.status(200).json({
        success: true,
        data: { quote },
      });
    } catch (error) {
      next(error);
    }
  }
}
