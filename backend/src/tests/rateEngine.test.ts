import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RateEngineService } from '../services/rateEngine.service';
import { OrderType, PaymentType, RouteType } from '@prisma/client';

// Mock Prisma & ZoneService for deterministic unit testing
vi.mock('../config/prisma', () => ({
  prisma: {
    rateCard: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock('../services/zone.service', () => ({
  ZoneService: {
    resolveZone: vi.fn().mockImplementation((params) => {
      if (params.pincode === '560001') {
        return Promise.resolve({ id: 'z1-id', name: 'Zone Z1', code: 'Z1' });
      }
      if (params.pincode === '560038') {
        return Promise.resolve({ id: 'z2-id', name: 'Zone Z2', code: 'Z2' });
      }
      return Promise.resolve({ id: 'z1-id', name: 'Zone Z1', code: 'Z1' });
    }),
    determineRouteType: vi.fn().mockImplementation((pId, dId) => {
      return pId === dId ? RouteType.INTRA_ZONE : RouteType.INTER_ZONE;
    }),
  },
}));

describe('RateEngineService Pricing & Weight Engine', () => {
  it('should calculate volumetric weight using standard divisor (L*B*H)/5000', () => {
    // 50 x 40 x 30 cm = 60,000 / 5000 = 12.0 kg
    const volWeight = RateEngineService.calculateVolumetricWeight(50, 40, 30);
    expect(volWeight).toBe(12.0);
  });

  it('should throw error for non-positive dimensions', () => {
    expect(() => RateEngineService.calculateVolumetricWeight(0, 10, 10)).toThrow();
    expect(() => RateEngineService.calculateVolumetricWeight(10, -5, 10)).toThrow();
  });

  it('should set chargeable weight to actual weight when actual > volumetric', () => {
    const actual = 10.0;
    const vol = 4.0;
    const chargeable = RateEngineService.calculateChargeableWeight(actual, vol);
    expect(chargeable).toBe(10.0);
  });

  it('should set chargeable weight to volumetric weight when volumetric > actual', () => {
    const actual = 2.0;
    const vol = 12.0;
    const chargeable = RateEngineService.calculateChargeableWeight(actual, vol);
    expect(chargeable).toBe(12.0);
  });

  it('should throw error for non-positive actual weight', () => {
    expect(() => RateEngineService.calculateChargeableWeight(0, 5.0)).toThrow();
    expect(() => RateEngineService.calculateChargeableWeight(-2, 5.0)).toThrow();
  });

  it('should calculate correct price breakdown for B2C Prepaid Intra-Zone', async () => {
    const quote = await RateEngineService.calculateQuote({
      length: 20,
      breadth: 10,
      height: 10, // Vol = (20*10*10)/5000 = 0.4kg
      actualWeight: 1.5, // Chargeable = 1.5kg
      orderType: OrderType.B2C,
      paymentType: PaymentType.PREPAID,
      pickupPincode: '560001',
      dropPincode: '560001',
    });

    expect(quote.routeType).toBe(RouteType.INTRA_ZONE);
    expect(quote.chargeableWeight).toBe(1.5);
    expect(quote.isVolumetricHigher).toBe(false);
    expect(quote.codFare).toBe(0.0);
    expect(quote.baseFare).toBeGreaterThan(0);
    expect(quote.totalAmount).toBe(quote.baseFare + quote.weightFare + quote.codFare);
  });

  it('should calculate correct price breakdown for B2B COD Inter-Zone', async () => {
    const quote = await RateEngineService.calculateQuote({
      length: 40,
      breadth: 30,
      height: 25, // Vol = 6.0kg
      actualWeight: 8.0, // Chargeable = 8.0kg
      orderType: OrderType.B2B,
      paymentType: PaymentType.COD,
      orderValue: 10000,
      pickupPincode: '560001',
      dropPincode: '560038',
    });

    expect(quote.routeType).toBe(RouteType.INTER_ZONE);
    expect(quote.chargeableWeight).toBe(8.0);
    expect(quote.codFare).toBeGreaterThan(0);
    expect(quote.totalAmount).toBe(quote.baseFare + quote.weightFare + quote.codFare);
  });
});
