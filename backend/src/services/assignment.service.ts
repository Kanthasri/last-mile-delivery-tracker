import { prisma } from '../config/prisma';
import { AgentStatus, OrderStatus, Role } from '@prisma/client';
import { calculateHaversineDistance } from '../utils/distance';
import { AgentAssignmentScore } from '../types';
import { NotificationService } from './notification.service';
import { AuditLogService } from './audit.service';

export class AssignmentService {
  /**
   * Finds the best delivery agent for a given order using understandable scoring:
   * 1. Candidate agents: isOnline === true, status === AVAILABLE
   * 2. Active load derivation: activeOrdersCount < maxCapacity
   * 3. Proximity: Haversine distance to pickup address
   * 4. Preference: Same zone bonus
   * 5. Select lowest score
   */
  static async findBestAgent(params: {
    pickupLat: number;
    pickupLng: number;
    pickupZoneId?: string | null;
  }): Promise<AgentAssignmentScore | null> {
    const { pickupLat, pickupLng, pickupZoneId } = params;

    // Fetch candidate agents who are online and marked AVAILABLE
    const candidateAgents = await prisma.agentProfile.findMany({
      where: {
        isOnline: true,
        status: AgentStatus.AVAILABLE,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true },
        },
        assignedZone: true,
      },
    });

    if (candidateAgents.length === 0) {
      return null;
    }

    const scoredAgents: AgentAssignmentScore[] = [];

    for (const agent of candidateAgents) {
      // Dynamically derive active orders count (avoiding state sync bugs)
      const activeOrdersCount = await prisma.order.count({
        where: {
          agentId: agent.userId,
          status: {
            in: [
              OrderStatus.ASSIGNED,
              OrderStatus.PICKED_UP,
              OrderStatus.IN_TRANSIT,
              OrderStatus.OUT_FOR_DELIVERY,
            ],
          },
        },
      });

      // Strict capacity check
      if (activeOrdersCount >= agent.maxCapacity) {
        continue;
      }

      // Calculate Haversine distance from agent's current coordinates to pickup point
      const distanceKm = calculateHaversineDistance(
        agent.currentLat,
        agent.currentLng,
        pickupLat,
        pickupLng
      );

      // Check same zone match
      const isZoneMatch = Boolean(
        pickupZoneId && agent.assignedZoneId === pickupZoneId
      );

      /**
       * Understandable Scoring Formula:
       * Base score = distance in kilometers
       * Same-zone bonus = -3.0 km reduction
       * Workload balance = +0.5 km per active order
       */
      const zoneBonus = isZoneMatch ? -3.0 : 0;
      const workloadCost = activeOrdersCount * 0.5;
      const totalScore = Math.max(0.1, distanceKm + workloadCost + zoneBonus);

      scoredAgents.push({
        agentId: agent.userId,
        agentName: agent.user.name,
        agentEmail: agent.user.email,
        distanceKm,
        activeOrdersCount,
        isZoneMatch,
        score: Math.round(totalScore * 100) / 100,
        vehicleType: agent.vehicleType,
        rating: agent.rating,
      });
    }

    if (scoredAgents.length === 0) {
      return null;
    }

    // Sort ascending by score (lowest score = best candidate)
    scoredAgents.sort((a, b) => a.score - b.score);

    return scoredAgents[0];
  }

  /**
   * Executes auto-assignment for an order
   */
  static async autoAssignOrder(orderId: string, actorId?: string, actorRole: Role = Role.ADMIN) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: true,
        pickupAddress: true,
      },
    });

    if (!order) {
      throw new Error(`Order with ID ${orderId} not found`);
    }

    if (
      order.status !== OrderStatus.CREATED &&
      order.status !== OrderStatus.RESCHEDULED &&
      order.status !== OrderStatus.FAILED
    ) {
      throw new Error(
        `Cannot auto-assign order in status ${order.status}. Only CREATED, RESCHEDULED, or FAILED orders can be assigned.`
      );
    }

    const pickupLat = order.pickupAddress.latitude;
    const pickupLng = order.pickupAddress.longitude;

    const bestAgent = await this.findBestAgent({
      pickupLat,
      pickupLng,
      pickupZoneId: order.pickupZoneId,
    });

    if (!bestAgent) {
      throw new Error(
        'No available delivery agents found. All online agents are currently at max capacity or offline.'
      );
    }

    // Atomically assign the agent and record tracking event + audit log
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const assigned = await tx.order.update({
        where: { id: orderId },
        data: {
          agentId: bestAgent.agentId,
          status: OrderStatus.ASSIGNED,
          assignedAt: new Date(),
        },
        include: {
          customer: true,
          agent: {
            include: { agentProfile: true },
          },
        },
      });

      await tx.trackingEvent.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: OrderStatus.ASSIGNED,
          actorId: actorId || bestAgent.agentId,
          actorRole,
          actorName: actorRole === Role.ADMIN ? 'Admin (Auto-Assign)' : 'System Auto-Dispatcher',
          remarks: `Auto-assigned to agent ${bestAgent.agentName} (Distance: ${bestAgent.distanceKm} km, Match Score: ${bestAgent.score})`,
        },
      });

      return assigned;
    });

    // Record audit log entry
    await AuditLogService.logAction({
      actorId: actorId || bestAgent.agentId,
      action: 'AGENT_AUTO_ASSIGNMENT',
      entityType: 'ORDER',
      entityId: orderId,
      reason: `Auto-assigned agent ${bestAgent.agentName} (${bestAgent.agentId})`,
      metadata: { score: bestAgent.score, distanceKm: bestAgent.distanceKm },
    });

    // Send notifications
    if (updatedOrder.customer?.email) {
      await NotificationService.sendOrderStatusNotification(
        updatedOrder,
        OrderStatus.ASSIGNED,
        `Your order #${order.trackingNumber} has been assigned to delivery agent ${bestAgent.agentName}.`
      );
    }

    return {
      order: updatedOrder,
      assignedAgent: bestAgent,
    };
  }

  /**
   * Manually assigns a specific agent to an order (Admin override)
   */
  static async manuallyAssignOrder(
    orderId: string,
    agentUserId: string,
    actorId: string,
    actorRole: Role = Role.ADMIN,
    actorName = 'Admin',
    reason = 'Manual admin assignment'
  ) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new Error(`Order with ID ${orderId} not found`);
    }

    const agent = await prisma.user.findUnique({
      where: { id: agentUserId },
      include: { agentProfile: true },
    });

    if (!agent || agent.role !== Role.AGENT) {
      throw new Error('Selected user is not a valid delivery agent');
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          agentId: agent.id,
          status: OrderStatus.ASSIGNED,
          assignedAt: new Date(),
        },
        include: {
          customer: true,
          agent: { include: { agentProfile: true } },
        },
      });

      await tx.trackingEvent.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: OrderStatus.ASSIGNED,
          actorId,
          actorRole,
          actorName,
          remarks: `Manually assigned to agent ${agent.name}. Reason: ${reason}`,
        },
      });

      return updated;
    });

    // Record Audit Log
    await AuditLogService.logAction({
      actorId,
      action: 'ADMIN_MANUAL_AGENT_ASSIGNMENT',
      entityType: 'ORDER',
      entityId: orderId,
      reason,
      metadata: { assignedAgentId: agent.id, agentName: agent.name },
    });

    // Send notification
    if (updatedOrder.customer?.email) {
      await NotificationService.sendOrderStatusNotification(
        updatedOrder,
        OrderStatus.ASSIGNED,
        `Your order #${order.trackingNumber} has been assigned to delivery partner ${agent.name}.`
      );
    }

    return updatedOrder;
  }
}
