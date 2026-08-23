import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import { OrderStatus, Role, AgentStatus } from '@prisma/client';

export class AnalyticsController {
  static async getDashboardStats(req: Request, res: Response, next: NextFunction) {
    try {
      const [
        totalOrders,
        deliveredOrders,
        failedOrders,
        inTransitOrders,
        createdOrders,
        rescheduledOrders,
        b2bOrders,
        b2cOrders,
        codOrders,
        prepaidOrders,
        revenueData,
        totalAgents,
        availableAgents,
        zones,
        recentTrackingEvents,
      ] = await Promise.all([
        prisma.order.count(),
        prisma.order.count({ where: { status: OrderStatus.DELIVERED } }),
        prisma.order.count({ where: { status: OrderStatus.FAILED } }),
        prisma.order.count({
          where: {
            status: {
              in: [
                OrderStatus.ASSIGNED,
                OrderStatus.PICKED_UP,
                OrderStatus.IN_TRANSIT,
                OrderStatus.OUT_FOR_DELIVERY,
              ],
            },
          },
        }),
        prisma.order.count({ where: { status: OrderStatus.CREATED } }),
        prisma.order.count({ where: { status: OrderStatus.RESCHEDULED } }),
        prisma.order.count({ where: { orderType: 'B2B' } }),
        prisma.order.count({ where: { orderType: 'B2C' } }),
        prisma.order.count({ where: { paymentType: 'COD' } }),
        prisma.order.count({ where: { paymentType: 'PREPAID' } }),
        prisma.order.aggregate({
          _sum: {
            totalAmount: true,
            baseFare: true,
            weightFare: true,
            codFare: true,
          },
        }),
        prisma.user.count({ where: { role: Role.AGENT } }),
        prisma.agentProfile.count({
          where: { isOnline: true, status: AgentStatus.AVAILABLE },
        }),
        prisma.zone.findMany({
          select: {
            id: true,
            name: true,
            code: true,
            _count: {
              select: {
                pickupOrders: true,
                dropOrders: true,
                agents: true,
              },
            },
          },
        }),
        prisma.trackingEvent.findMany({
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            order: {
              select: { trackingNumber: true, status: true, totalAmount: true },
            },
          },
        }),
      ]);

      const deliverySuccessRate =
        totalOrders > 0
          ? Math.round((deliveredOrders / (deliveredOrders + failedOrders || 1)) * 1000) / 10
          : 100;

      const failureRate =
        totalOrders > 0
          ? Math.round((failedOrders / (totalOrders || 1)) * 1000) / 10
          : 0;

      return res.status(200).json({
        success: true,
        data: {
          kpi: {
            totalOrders,
            deliveredOrders,
            failedOrders,
            inTransitOrders,
            createdOrders,
            rescheduledOrders,
            deliverySuccessRate,
            failureRate,
            totalRevenue: revenueData._sum.totalAmount || 0,
            baseRevenue: revenueData._sum.baseFare || 0,
            weightRevenue: revenueData._sum.weightFare || 0,
            codRevenue: revenueData._sum.codFare || 0,
            totalAgents,
            availableAgents,
          },
          split: {
            b2bOrders,
            b2cOrders,
            codOrders,
            prepaidOrders,
          },
          zones: zones.map((z) => ({
            id: z.id,
            name: z.name,
            code: z.code,
            ordersCount: z._count.pickupOrders + z._count.dropOrders,
            agentsCount: z._count.agents,
          })),
          recentActivity: recentTrackingEvents,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
