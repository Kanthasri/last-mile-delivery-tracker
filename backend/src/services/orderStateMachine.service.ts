import { prisma } from '../config/prisma';
import { OrderStatus, Role } from '@prisma/client';
import { StatusTransitionPayload, ReschedulePayload, AdminOverridePayload } from '../types';
import { NotificationService } from './notification.service';
import { AssignmentService } from './assignment.service';
import { AuditLogService } from './audit.service';

export class OrderStateMachineService {
  /**
   * Valid forward transitions for normal business flow
   */
  private static readonly VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
    [OrderStatus.CREATED]: [OrderStatus.ASSIGNED, OrderStatus.CANCELLED],
    [OrderStatus.ASSIGNED]: [OrderStatus.PICKED_UP, OrderStatus.CANCELLED],
    [OrderStatus.PICKED_UP]: [OrderStatus.IN_TRANSIT, OrderStatus.FAILED],
    [OrderStatus.IN_TRANSIT]: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.FAILED],
    [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED, OrderStatus.FAILED],
    [OrderStatus.DELIVERED]: [], // Terminal state for normal agent/customer workflow
    [OrderStatus.FAILED]: [OrderStatus.RESCHEDULED, OrderStatus.CANCELLED],
    [OrderStatus.RESCHEDULED]: [OrderStatus.ASSIGNED, OrderStatus.CANCELLED],
    [OrderStatus.CANCELLED]: [], // Terminal state for normal workflow
  };

  /**
   * Validates normal state transitions (Non-admin)
   */
  static isValidTransition(
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    actorRole: Role
  ): { valid: boolean; reason?: string } {
    if (fromStatus === toStatus) {
      return { valid: false, reason: `Order is already in ${toStatus} status` };
    }

    if (actorRole === Role.ADMIN) {
      return { valid: true };
    }

    const allowedNextStates = this.VALID_TRANSITIONS[fromStatus] || [];
    if (!allowedNextStates.includes(toStatus)) {
      return {
        valid: false,
        reason: `Illegal state transition from ${fromStatus} to ${toStatus}. Allowed transitions: ${allowedNextStates.join(', ') || 'None (Terminal state)'}`,
      };
    }

    return { valid: true };
  }

  /**
   * Advances order status with transactional safety and immutable tracking event
   */
  static async transitionStatus(
    orderId: string,
    payload: StatusTransitionPayload
  ) {
    const {
      toStatus,
      actorId,
      actorRole,
      actorName,
      remarks,
      locationLat,
      locationLng,
      failureReason,
      failureNotes,
      deliveryNotes,
    } = payload;

    const currentOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true, agent: true },
    });

    if (!currentOrder) {
      throw new Error(`Order #${orderId} not found`);
    }

    // Validate state machine rule for non-admin or standard transitions
    const validation = this.isValidTransition(
      currentOrder.status,
      toStatus,
      actorRole
    );
    if (!validation.valid) {
      throw new Error(validation.reason);
    }

    // Role-specific permission check
    if (actorRole === Role.AGENT) {
      if (currentOrder.agentId !== actorId) {
        throw new Error('You are not authorized to update an order assigned to another agent.');
      }
    }

    const now = new Date();
    const updateData: any = {
      status: toStatus,
    };

    if (toStatus === OrderStatus.PICKED_UP) {
      updateData.pickedUpAt = now;
    } else if (toStatus === OrderStatus.DELIVERED) {
      updateData.deliveredAt = now;
      if (deliveryNotes) updateData.deliveryNotes = deliveryNotes;
    } else if (toStatus === OrderStatus.FAILED) {
      updateData.failedAt = now;
      updateData.failureReason = failureReason || 'Customer unavailable';
      updateData.failureNotes = failureNotes || '';
    }

    // Atomic transaction: Update Order + Insert TrackingEvent
    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: orderId },
        data: updateData,
        include: {
          customer: true,
          agent: { include: { agentProfile: true } },
          pickupZone: true,
          dropZone: true,
        },
      });

      let eventRemark = remarks || `Status transitioned from ${currentOrder.status} to ${toStatus}`;
      if (toStatus === OrderStatus.FAILED) {
        eventRemark = `Delivery attempt failed: ${failureReason || 'Customer unavailable'}. ${failureNotes || ''}`;
      } else if (toStatus === OrderStatus.DELIVERED) {
        eventRemark = `Package delivered successfully. ${deliveryNotes ? `Notes: ${deliveryNotes}` : ''}`;
      }

      await tx.trackingEvent.create({
        data: {
          orderId,
          fromStatus: currentOrder.status,
          toStatus,
          actorId,
          actorRole,
          actorName,
          remarks: eventRemark,
          locationLat,
          locationLng,
        },
      });

      return order;
    });

    // Asynchronously dispatch notification to customer
    await NotificationService.sendOrderStatusNotification(
      updatedOrder,
      toStatus,
      toStatus === OrderStatus.FAILED
        ? `Delivery attempt failed: ${failureReason}. Please click the link below to reschedule a convenient delivery time.`
        : undefined
    );

    return updatedOrder;
  }

  /**
   * Explicit Admin Override Handler:
   * Allows admin to override order status to any state (e.g. DELIVERED -> IN_TRANSIT),
   * creating an immutable TrackingEvent AND a structured AuditLog entry.
   */
  static async adminOverrideStatus(
    orderId: string,
    payload: AdminOverridePayload
  ) {
    const { toStatus, targetAgentId, adminId, adminName, reason } = payload;

    const currentOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true, agent: true },
    });

    if (!currentOrder) {
      throw new Error(`Order #${orderId} not found`);
    }

    const updateData: any = {
      status: toStatus,
    };

    if (targetAgentId) {
      updateData.agentId = targetAgentId;
      updateData.assignedAt = new Date();
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: orderId },
        data: updateData,
        include: {
          customer: true,
          agent: { include: { agentProfile: true } },
          pickupZone: true,
          dropZone: true,
        },
      });

      await tx.trackingEvent.create({
        data: {
          orderId,
          fromStatus: currentOrder.status,
          toStatus,
          actorId: adminId,
          actorRole: Role.ADMIN,
          actorName: adminName,
          remarks: `[ADMIN OVERRIDE] Status changed from ${currentOrder.status} to ${toStatus}. Reason: ${reason}`,
        },
      });

      return order;
    });

    // Record Audit Log Entry
    await AuditLogService.logAction({
      actorId: adminId,
      action: 'ADMIN_STATUS_OVERRIDE',
      entityType: 'ORDER',
      entityId: orderId,
      reason,
      metadata: {
        fromStatus: currentOrder.status,
        toStatus,
        targetAgentId,
        adminName,
      },
    });

    return updatedOrder;
  }

  /**
   * Reschedules a failed or pending order
   */
  static async rescheduleOrder(
    orderId: string,
    payload: ReschedulePayload
  ) {
    const {
      scheduledDeliveryDate,
      rescheduleSlot,
      rescheduleReason,
      actorId,
      actorRole,
      actorName,
    } = payload;

    const currentOrder = await prisma.order.findUnique({
      where: { id: orderId },
      include: { customer: true, agent: true },
    });

    if (!currentOrder) {
      throw new Error(`Order #${orderId} not found`);
    }

    if (
      currentOrder.status !== OrderStatus.FAILED &&
      currentOrder.status !== OrderStatus.CREATED &&
      currentOrder.status !== OrderStatus.ASSIGNED
    ) {
      throw new Error(
        `Cannot reschedule order in status ${currentOrder.status}. Only FAILED or pending orders can be rescheduled.`
      );
    }

    const scheduledDateObj = new Date(scheduledDeliveryDate);

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.RESCHEDULED,
          rescheduledAt: new Date(),
          scheduledDeliveryDate: scheduledDateObj,
          rescheduleSlot,
          rescheduleReason,
          failureReason: null,
          failureNotes: null,
        },
        include: {
          customer: true,
          agent: true,
          pickupZone: true,
          dropZone: true,
        },
      });

      await tx.trackingEvent.create({
        data: {
          orderId,
          fromStatus: currentOrder.status,
          toStatus: OrderStatus.RESCHEDULED,
          actorId,
          actorRole,
          actorName,
          remarks: `Delivery rescheduled for ${scheduledDateObj.toLocaleDateString()} (${rescheduleSlot}). Reason: ${rescheduleReason}`,
        },
      });

      return order;
    });

    await NotificationService.sendOrderStatusNotification(
      updatedOrder,
      OrderStatus.RESCHEDULED,
      `Your delivery has been rescheduled for ${scheduledDateObj.toLocaleDateString()} (${rescheduleSlot}).`
    );

    try {
      await AssignmentService.autoAssignOrder(orderId, actorId, actorRole);
    } catch (err: any) {
      console.log('[Reschedule] Auto-assignment queued for rescheduled dispatch:', err.message);
    }

    return updatedOrder;
  }
}
