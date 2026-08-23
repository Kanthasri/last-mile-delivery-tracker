import { describe, it, expect, vi } from 'vitest';
import { AssignmentService } from '../services/assignment.service';

vi.mock('../config/prisma', () => ({
  prisma: {
    agentProfile: {
      findMany: vi.fn().mockResolvedValue([
        {
          userId: 'agent-1',
          currentLat: 12.97,
          currentLng: 77.59,
          isOnline: true,
          status: 'AVAILABLE',
          assignedZoneId: 'z1-id',
          maxCapacity: 5,
          vehicleType: 'BIKE',
          rating: 4.8,
          user: { id: 'agent-1', name: 'Mike Agent', email: 'mike@test.com', phone: '1234' },
        },
        {
          userId: 'agent-2',
          currentLat: 13.05,
          currentLng: 77.65,
          isOnline: true,
          status: 'AVAILABLE',
          assignedZoneId: 'z2-id',
          maxCapacity: 5,
          vehicleType: 'VAN',
          rating: 4.5,
          user: { id: 'agent-2', name: 'Emily Agent', email: 'emily@test.com', phone: '5678' },
        },
      ]),
    },
    order: {
      count: vi.fn().mockResolvedValue(1),
    },
  },
}));

describe('AssignmentService Nearest Agent Scoring', () => {
  it('should pick candidate agent closest to pickup coordinates with same zone preference', async () => {
    const bestAgent = await AssignmentService.findBestAgent({
      pickupLat: 12.971,
      pickupLng: 77.591,
      pickupZoneId: 'z1-id',
    });

    expect(bestAgent).not.toBeNull();
    expect(bestAgent?.agentId).toBe('agent-1');
    expect(bestAgent?.isZoneMatch).toBe(true);
    expect(bestAgent?.distanceKm).toBeLessThan(1.0);
  });
});
