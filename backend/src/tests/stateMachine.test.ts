import { describe, it, expect } from 'vitest';
import { OrderStateMachineService } from '../services/orderStateMachine.service';
import { OrderStatus, Role } from '@prisma/client';

describe('OrderStateMachineService State Machine Rules', () => {
  it('should allow valid forward status transitions for non-admin actors', () => {
    const check1 = OrderStateMachineService.isValidTransition(OrderStatus.CREATED, OrderStatus.ASSIGNED, Role.AGENT);
    expect(check1.valid).toBe(true);

    const check2 = OrderStateMachineService.isValidTransition(OrderStatus.ASSIGNED, OrderStatus.PICKED_UP, Role.AGENT);
    expect(check2.valid).toBe(true);

    const check3 = OrderStateMachineService.isValidTransition(OrderStatus.PICKED_UP, OrderStatus.IN_TRANSIT, Role.AGENT);
    expect(check3.valid).toBe(true);

    const check4 = OrderStateMachineService.isValidTransition(OrderStatus.IN_TRANSIT, OrderStatus.OUT_FOR_DELIVERY, Role.AGENT);
    expect(check4.valid).toBe(true);

    const check5 = OrderStateMachineService.isValidTransition(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, Role.AGENT);
    expect(check5.valid).toBe(true);
  });

  it('should reject illegal state transitions for non-admin actors', () => {
    const check = OrderStateMachineService.isValidTransition(OrderStatus.CREATED, OrderStatus.DELIVERED, Role.AGENT);
    expect(check.valid).toBe(false);
    expect(check.reason).toContain('Illegal state transition');
  });

  it('should allow Admin override for any state transition', () => {
    const check = OrderStateMachineService.isValidTransition(OrderStatus.DELIVERED, OrderStatus.IN_TRANSIT, Role.ADMIN);
    expect(check.valid).toBe(true);
  });
});
