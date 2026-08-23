import { Request, Response, NextFunction } from 'express';
import { AuditLogService } from '../services/audit.service';

export class AuditController {
  static async getLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const { entityType, entityId, actorId, limit } = req.query as Record<string, string>;

      const logs = await AuditLogService.getLogs({
        entityType,
        entityId,
        actorId,
        limit: limit ? parseInt(limit, 10) : 100,
      });

      return res.status(200).json({
        success: true,
        data: { logs },
      });
    } catch (error) {
      next(error);
    }
  }
}
