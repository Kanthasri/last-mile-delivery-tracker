import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { OrderStatus, OrderType, PaymentType, Role } from '@prisma/client';
import { RateEngineService } from '../services/rateEngine.service';
import { OrderStateMachineService } from '../services/orderStateMachine.service';
import { AssignmentService } from '../services/assignment.service';
import { NotificationService } from '../services/notification.service';

export const addressSchema = z.object({
  line1: z.string().min(3, 'Address line 1 is required'),
  line2: z.string().optional(),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  pincode: z.string().min(3, 'Pincode is required'),
  latitude: z.number(),
  longitude: z.number(),
});

export const quoteSchema = z.object({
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

export const createOrderSchema = z.object({
  customerId: z.string().optional(), // Admin can create on behalf of customer
  orderType: z.nativeEnum(OrderType).default(OrderType.B2C),
  paymentType: z.nativeEnum(PaymentType).default(PaymentType.PREPAID),
  orderValue: z.number().nonnegative().default(0),
  declaredContent: z.string().optional(),

  length: z.number().positive('Length must be greater than 0 cm'),
  breadth: z.number().positive('Breadth must be greater than 0 cm'),
  height: z.number().positive('Height must be greater than 0 cm'),
  actualWeight: z.number().positive('Actual weight must be greater than 0 kg'),

  pickupAddress: addressSchema,
  dropAddress: addressSchema,

  deliveryNotes: z.string().optional(),
  autoAssign: z.boolean().default(false),
});

export const updateStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  remarks: z.string().optional(),
  locationLat: z.number().optional(),
  locationLng: z.number().optional(),
  failureReason: z.string().optional(),
  failureNotes: z.string().optional(),
  deliveryNotes: z.string().optional(),
});

export const adminOverrideSchema = z.object({
  toStatus: z.nativeEnum(OrderStatus),
  targetAgentId: z.string().optional(),
  reason: z.string().min(3, 'Reason for admin override is required'),
});

export const rescheduleSchema = z.object({
  scheduledDeliveryDate: z.string().min(1, 'Date is required'),
  rescheduleSlot: z.string().min(1, 'Time slot is required'),
  rescheduleReason: z.string().min(2, 'Reason is required'),
});

export const manualAssignSchema = z.object({
  agentId: z.string().uuid('Valid agent user ID is required'),
  reason: z.string().optional(),
});

export class OrderController {
  private static generateTrackingNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `LMT-${timestamp}-${randomHex}`;
  }

  /**
   * Quote Estimation Endpoint (No Order Persistence)
   * POST /api/orders/quote
   */
  static async calculateQuote(req: Request, res: Response, next: NextFunction) {
    try {
      const body = quoteSchema.parse(req.body);

      const quote = await RateEngineService.calculateQuote({
        length: body.length,
        breadth: body.breadth,
        height: body.height,
        actualWeight: body.actualWeight,
        orderType: body.orderType,
        paymentType: body.paymentType,
        orderValue: body.orderValue,
        pickupPincode: body.pickupPincode,
        pickupLat: body.pickupLat,
        pickupLng: body.pickupLng,
        dropPincode: body.dropPincode,
        dropLat: body.dropLat,
        dropLng: body.dropLng,
      });

      return res.status(200).json({
        success: true,
        message: 'Order rate quote calculated successfully',
        data: { quote },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Order Creation Endpoint (Server recalculates price independently)
   * POST /api/orders
   */
  static async createOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const body = createOrderSchema.parse(req.body);

      let customerId = user.userId;
      if (user.role === Role.ADMIN && body.customerId) {
        customerId = body.customerId;
      }

      // Server recalculates pricing quote independently from inputs (Never trust frontend price)
      const quote = await RateEngineService.calculateQuote({
        length: body.length,
        breadth: body.breadth,
        height: body.height,
        actualWeight: body.actualWeight,
        orderType: body.orderType,
        paymentType: body.paymentType,
        orderValue: body.orderValue,
        pickupPincode: body.pickupAddress.pincode,
        pickupLat: body.pickupAddress.latitude,
        pickupLng: body.pickupAddress.longitude,
        dropPincode: body.dropAddress.pincode,
        dropLat: body.dropAddress.latitude,
        dropLng: body.dropAddress.longitude,
      });

      const trackingNumber = OrderController.generateTrackingNumber();

      // Transactionally create Address records, Order record, and initial TrackingEvent
      const order = await prisma.$transaction(async (tx) => {
        const pickupAddrRecord = await tx.address.create({
          data: {
            line1: body.pickupAddress.line1,
            line2: body.pickupAddress.line2,
            city: body.pickupAddress.city,
            state: body.pickupAddress.state,
            pincode: body.pickupAddress.pincode,
            latitude: body.pickupAddress.latitude,
            longitude: body.pickupAddress.longitude,
          },
        });

        const dropAddrRecord = await tx.address.create({
          data: {
            line1: body.dropAddress.line1,
            line2: body.dropAddress.line2,
            city: body.dropAddress.city,
            state: body.dropAddress.state,
            pincode: body.dropAddress.pincode,
            latitude: body.dropAddress.latitude,
            longitude: body.dropAddress.longitude,
          },
        });

        const newOrder = await tx.order.create({
          data: {
            trackingNumber,
            customerId,
            orderType: body.orderType,
            paymentType: body.paymentType,
            orderValue: body.orderValue || 0,
            declaredContent: body.declaredContent,

            length: body.length,
            breadth: body.breadth,
            height: body.height,
            actualWeight: body.actualWeight,
            volumetricWeight: quote.volumetricWeight,
            chargeableWeight: quote.chargeableWeight,

            pickupAddressId: pickupAddrRecord.id,
            pickupZoneId: quote.pickupZone.id,

            dropAddressId: dropAddrRecord.id,
            dropZoneId: quote.dropZone.id,

            routeType: quote.routeType,
            baseFare: quote.baseFare,
            weightFare: quote.weightFare,
            codFare: quote.codFare,
            taxAmount: quote.taxAmount,
            totalAmount: quote.totalAmount,

            status: OrderStatus.CREATED,
            deliveryNotes: body.deliveryNotes,
          },
          include: {
            customer: { select: { id: true, name: true, email: true, phone: true } },
            pickupAddress: true,
            dropAddress: true,
            pickupZone: true,
            dropZone: true,
          },
        });

        await tx.trackingEvent.create({
          data: {
            orderId: newOrder.id,
            fromStatus: null,
            toStatus: OrderStatus.CREATED,
            actorId: user.userId,
            actorRole: user.role,
            actorName: user.name,
            remarks: `Order registered by ${user.role === Role.ADMIN ? 'Admin' : 'Customer'} with ${quote.routeType} routing. Total charge: ₹${quote.totalAmount.toFixed(2)}`,
            locationLat: body.pickupAddress.latitude,
            locationLng: body.pickupAddress.longitude,
          },
        });

        return newOrder;
      });

      // Dispatch order creation notification
      await NotificationService.sendOrderStatusNotification(
        order,
        OrderStatus.CREATED,
        `Your shipment #${order.trackingNumber} has been registered and is pending dispatch.`
      );

      // Trigger auto-assignment if requested
      if (body.autoAssign) {
        try {
          await AssignmentService.autoAssignOrder(order.id, user.userId, user.role);
        } catch (err: any) {
          console.log('[AutoAssign on Create] Agent unassigned:', err.message);
        }
      }

      const finalOrder = await prisma.order.findUnique({
        where: { id: order.id },
        include: {
          customer: { select: { id: true, name: true, email: true, phone: true } },
          agent: { select: { id: true, name: true, email: true, phone: true } },
          pickupAddress: true,
          dropAddress: true,
          pickupZone: true,
          dropZone: true,
          trackingEvents: { orderBy: { createdAt: 'desc' } },
        },
      });

      return res.status(201).json({
        success: true,
        message: 'Order created successfully',
        data: {
          order: finalOrder,
          pricingBreakdown: quote,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async getOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const {
        status,
        zoneId,
        agentId,
        customerId,
        orderType,
        paymentType,
        search,
        page = '1',
        limit = '20',
      } = req.query as Record<string, string>;

      const pageNum = Math.max(1, parseInt(page, 10) || 1);
      const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
      const skip = (pageNum - 1) * limitNum;

      const where: any = {};

      if (user.role === Role.CUSTOMER) {
        where.customerId = user.userId;
      } else if (user.role === Role.AGENT) {
        where.agentId = user.userId;
      } else if (user.role === Role.ADMIN) {
        if (customerId) where.customerId = customerId;
        if (agentId) where.agentId = agentId;
      }

      if (status) {
        const statuses = status.split(',') as OrderStatus[];
        where.status = { in: statuses };
      }

      if (orderType) where.orderType = orderType as OrderType;
      if (paymentType) where.paymentType = paymentType as PaymentType;

      if (zoneId) {
        where.OR = [
          { pickupZoneId: zoneId },
          { dropZoneId: zoneId },
        ];
      }

      if (search) {
        const term = search.trim();
        where.AND = [
          ...(where.AND || []),
          {
            OR: [
              { trackingNumber: { contains: term, mode: 'insensitive' } },
              { pickupAddress: { line1: { contains: term, mode: 'insensitive' } } },
              { dropAddress: { line1: { contains: term, mode: 'insensitive' } } },
              { customer: { name: { contains: term, mode: 'insensitive' } } },
              { customer: { email: { contains: term, mode: 'insensitive' } } },
            ],
          },
        ];
      }

      const [orders, totalCount] = await Promise.all([
        prisma.order.findMany({
          where,
          include: {
            customer: { select: { id: true, name: true, email: true, phone: true } },
            agent: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                agentProfile: true,
              },
            },
            pickupAddress: true,
            dropAddress: true,
            pickupZone: true,
            dropZone: true,
            _count: { select: { trackingEvents: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limitNum,
        }),
        prisma.order.count({ where }),
      ]);

      return res.status(200).json({
        success: true,
        data: {
          orders,
          pagination: {
            total: totalCount,
            page: pageNum,
            limit: limitNum,
            totalPages: Math.ceil(totalCount / limitNum),
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async getOrderByIdOrTracking(req: Request, res: Response, next: NextFunction) {
    try {
      const identifier = req.params.identifier as string;
      const user = req.user;

      const order = await prisma.order.findFirst({
        where: {
          OR: [
            { id: identifier },
            { trackingNumber: identifier },
          ],
        },
        include: {
          customer: { select: { id: true, name: true, email: true, phone: true } },
          agent: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              agentProfile: true,
            },
          },
          pickupAddress: true,
          dropAddress: true,
          pickupZone: true,
          dropZone: true,
          trackingEvents: {
            include: {
              actor: { select: { id: true, name: true, role: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
          notifications: {
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      });

      if (!order) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }

      if (user && user.role === Role.CUSTOMER && order.customerId !== user.userId) {
        return res.status(403).json({ success: false, message: 'Unauthorized access to this order' });
      }

      return res.status(200).json({
        success: true,
        data: { order },
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateOrderStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const body = updateStatusSchema.parse(req.body);

      const updatedOrder = await OrderStateMachineService.transitionStatus(id, {
        toStatus: body.status,
        actorId: user.userId,
        actorRole: user.role,
        actorName: user.name,
        remarks: body.remarks,
        locationLat: body.locationLat,
        locationLng: body.locationLng,
        failureReason: body.failureReason,
        failureNotes: body.failureNotes,
        deliveryNotes: body.deliveryNotes,
      });

      return res.status(200).json({
        success: true,
        message: `Order status successfully changed to ${body.status}`,
        data: { order: updatedOrder },
      });
    } catch (error) {
      next(error);
    }
  }

  static async adminOverride(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const body = adminOverrideSchema.parse(req.body);

      const updatedOrder = await OrderStateMachineService.adminOverrideStatus(id, {
        toStatus: body.toStatus,
        targetAgentId: body.targetAgentId,
        adminId: user.userId,
        adminName: user.name,
        reason: body.reason,
      });

      return res.status(200).json({
        success: true,
        message: `Order status overridden by Admin to ${body.toStatus}`,
        data: { order: updatedOrder },
      });
    } catch (error) {
      next(error);
    }
  }

  static async autoAssign(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const result = await AssignmentService.autoAssignOrder(id, user.userId, user.role);

      return res.status(200).json({
        success: true,
        message: `Order #${result.order.trackingNumber} successfully assigned to ${result.assignedAgent.agentName}`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  static async manualAssign(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const body = manualAssignSchema.parse(req.body);

      const updatedOrder = await AssignmentService.manuallyAssignOrder(
        id,
        body.agentId,
        user.userId,
        user.role,
        user.name,
        body.reason
      );

      return res.status(200).json({
        success: true,
        message: 'Agent assigned successfully',
        data: { order: updatedOrder },
      });
    } catch (error) {
      next(error);
    }
  }

  static async rescheduleOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const body = rescheduleSchema.parse(req.body);

      const updatedOrder = await OrderStateMachineService.rescheduleOrder(id, {
        scheduledDeliveryDate: body.scheduledDeliveryDate,
        rescheduleSlot: body.rescheduleSlot,
        rescheduleReason: body.rescheduleReason,
        actorId: user.userId,
        actorRole: user.role,
        actorName: user.name,
      });

      return res.status(200).json({
        success: true,
        message: 'Delivery successfully rescheduled',
        data: { order: updatedOrder },
      });
    } catch (error) {
      next(error);
    }
  }
}
