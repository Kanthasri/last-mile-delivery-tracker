import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';

export const createZoneSchema = z.object({
  name: z.string().min(2, 'Zone name is required'),
  code: z.string().min(2, 'Zone code is required').toUpperCase(),
  description: z.string().optional(),
  active: z.boolean().default(true),
});

export const addAreaSchema = z.object({
  pincode: z.string().min(3, 'Pincode is required'),
  areaName: z.string().min(2, 'Area name is required'),
  latMin: z.number().optional(),
  latMax: z.number().optional(),
  lngMin: z.number().optional(),
  lngMax: z.number().optional(),
});

export class ZoneController {
  static async getZones(req: Request, res: Response, next: NextFunction) {
    try {
      const zones = await prisma.zone.findMany({
        include: {
          areas: true,
          agents: {
            include: {
              user: {
                select: { id: true, name: true, email: true, phone: true },
              },
            },
          },
          _count: {
            select: {
              pickupOrders: true,
              dropOrders: true,
            },
          },
        },
        orderBy: { name: 'asc' },
      });

      return res.status(200).json({
        success: true,
        data: { zones },
      });
    } catch (error) {
      next(error);
    }
  }

  static async getZoneById(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const zone = await prisma.zone.findUnique({
        where: { id },
        include: {
          areas: true,
          agents: {
            include: {
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });

      if (!zone) {
        return res.status(404).json({ success: false, message: 'Zone not found' });
      }

      return res.status(200).json({
        success: true,
        data: { zone },
      });
    } catch (error) {
      next(error);
    }
  }

  static async createZone(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, code, description, active } = req.body;

      const existing = await prisma.zone.findFirst({
        where: {
          OR: [{ name }, { code: code.toUpperCase() }],
        },
      });

      if (existing) {
        return res.status(409).json({
          success: false,
          message: 'A zone with this name or code already exists',
        });
      }

      const zone = await prisma.zone.create({
        data: {
          name,
          code: code.toUpperCase(),
          description,
          active: active ?? true,
        },
        include: { areas: true },
      });

      return res.status(201).json({
        success: true,
        message: 'Zone created successfully',
        data: { zone },
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateZone(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      const { name, code, description, active } = req.body;

      const zone = await prisma.zone.update({
        where: { id },
        data: {
          ...(name && { name }),
          ...(code && { code: code.toUpperCase() }),
          ...(description !== undefined && { description }),
          ...(active !== undefined && { active }),
        },
        include: { areas: true },
      });

      return res.status(200).json({
        success: true,
        message: 'Zone updated successfully',
        data: { zone },
      });
    } catch (error) {
      next(error);
    }
  }

  static async deleteZone(req: Request, res: Response, next: NextFunction) {
    try {
      const id = req.params.id as string;
      await prisma.zone.delete({ where: { id } });

      return res.status(200).json({
        success: true,
        message: 'Zone deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  static async addAreaToZone(req: Request, res: Response, next: NextFunction) {
    try {
      const zoneId = req.params.id as string;
      const { pincode, areaName, latMin, latMax, lngMin, lngMax } = req.body;

      const area = await prisma.zoneArea.create({
        data: {
          zoneId,
          pincode: pincode.trim(),
          areaName: areaName.trim(),
          latMin,
          latMax,
          lngMin,
          lngMax,
        },
      });

      return res.status(201).json({
        success: true,
        message: 'Area added to zone successfully',
        data: { area },
      });
    } catch (error) {
      next(error);
    }
  }

  static async removeArea(req: Request, res: Response, next: NextFunction) {
    try {
      const areaId = req.params.areaId as string;
      await prisma.zoneArea.delete({ where: { id: areaId } });

      return res.status(200).json({
        success: true,
        message: 'Area removed successfully',
      });
    } catch (error) {
      next(error);
    }
  }
}
