import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { AgentStatus, OrderStatus, Role } from '@prisma/client';

export const updateLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const updateAgentStatusSchema = z.object({
  status: z.nativeEnum(AgentStatus).optional(),
  isOnline: z.boolean().optional(),
  assignedZoneId: z.string().nullable().optional(),
  maxCapacity: z.number().int().positive().optional(),
  vehicleType: z.string().optional(),
});

export class AgentController {
  static async getAgents(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, zoneId } = req.query as Record<string, string>;

      const where: any = { role: Role.AGENT };

      const agents = await prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          agentProfile: {
            include: { assignedZone: true },
          },
          _count: {
            select: {
              assignedOrders: {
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
              },
            },
          },
        },
        orderBy: { name: 'asc' },
      });

      // Filter by profile attributes if requested
      const formattedAgents = agents
        .filter((a) => {
          if (!a.agentProfile) return false;
          if (status && a.agentProfile.status !== status) return false;
          if (zoneId && a.agentProfile.assignedZoneId !== zoneId) return false;
          return true;
        })
        .map((a) => ({
          id: a.id,
          name: a.name,
          email: a.email,
          phone: a.phone,
          profile: a.agentProfile,
          activeOrdersCount: a._count.assignedOrders,
          isAvailable:
            a.agentProfile?.isOnline &&
            a.agentProfile?.status === AgentStatus.AVAILABLE &&
            a._count.assignedOrders < (a.agentProfile?.maxCapacity || 5),
        }));

      return res.status(200).json({
        success: true,
        data: { agents: formattedAgents },
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateLocation(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const { lat, lng } = req.body;

      const profile = await prisma.agentProfile.upsert({
        where: { userId: user.userId },
        update: {
          currentLat: lat,
          currentLng: lng,
        },
        create: {
          userId: user.userId,
          currentLat: lat,
          currentLng: lng,
          isOnline: true,
          status: AgentStatus.AVAILABLE,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Location updated',
        data: { profile },
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateAgentStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const user = req.user!;
      const { id } = req.params;
      const body = req.body;

      // Allow agent to update themselves, or Admin to update any agent
      const targetUserId = (user.role === Role.ADMIN ? id : user.userId) as string;

      const profile = await prisma.agentProfile.update({
        where: { userId: targetUserId },
        data: {
          ...(body.status && { status: body.status }),
          ...(body.isOnline !== undefined && { isOnline: body.isOnline }),
          ...(body.assignedZoneId !== undefined && { assignedZoneId: body.assignedZoneId }),
          ...(body.maxCapacity && { maxCapacity: body.maxCapacity }),
          ...(body.vehicleType && { vehicleType: body.vehicleType }),
        },
        include: { assignedZone: true },
      });

      return res.status(200).json({
        success: true,
        message: 'Agent profile updated',
        data: { profile },
      });
    } catch (error) {
      next(error);
    }
  }
}
