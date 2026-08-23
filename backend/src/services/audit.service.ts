import { prisma } from '../config/prisma';
import { AuditLogInput } from '../types';

export class AuditLogService {
  /**
   * Records an audit log entry for administrative or critical operations.
   */
  static async logAction(input: AuditLogInput) {
    try {
      return await prisma.auditLog.create({
        data: {
          actorId: input.actorId,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId,
          reason: input.reason,
          metadata: input.metadata ? JSON.parse(JSON.stringify(input.metadata)) : undefined,
        },
      });
    } catch (error) {
      console.error('[AuditLog error]: Failed to record audit log:', error);
      // Non-blocking catch to ensure core transactions complete, but logged
      return null;
    }
  }

  /**
   * Retrieves audit logs with optional filtering.
   */
  static async getLogs(filters?: { entityType?: string; entityId?: string; actorId?: string; limit?: number }) {
    const where: any = {};
    if (filters?.entityType) where.entityType = filters.entityType;
    if (filters?.entityId) where.entityId = filters.entityId;
    if (filters?.actorId) where.actorId = filters.actorId;

    return await prisma.auditLog.findMany({
      where,
      include: {
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: filters?.limit || 100,
    });
  }
}
