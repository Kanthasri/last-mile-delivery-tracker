import { prisma } from '../config/prisma';
import { OrderType, PaymentType, RouteType } from '@prisma/client';
import { CalculateQuoteInput, QuoteBreakdown } from '../types';
import { ZoneService } from './zone.service';
import { calculateHaversineDistance, estimateTravelTimeMinutes } from '../utils/distance';

export class RateEngineService {
  /**
   * Calculates Volumetric Weight using industry standard logistics divisor:
   * Volumetric Weight (kg) = (Length * Breadth * Height in cm) / 5000
   */
  static calculateVolumetricWeight(lengthCm: number, breadthCm: number, heightCm: number): number {
    if (lengthCm <= 0 || breadthCm <= 0 || heightCm <= 0) {
      throw new Error('Package dimensions (length, breadth, height) must be greater than 0');
    }
    const volWeight = (lengthCm * breadthCm * heightCm) / 5000;
    return Math.round(volWeight * 100) / 100;
  }

  /**
   * Calculates Chargeable Weight: higher of actual weight vs volumetric weight
   */
  static calculateChargeableWeight(actualWeightKg: number, volumetricWeightKg: number): number {
    if (actualWeightKg <= 0) {
      throw new Error('Actual weight must be greater than 0 kg');
    }
    const chargeable = Math.max(actualWeightKg, volumetricWeightKg);
    return Math.round(chargeable * 100) / 100;
  }

  /**
   * Complete Rate Calculation Engine:
   * 1. Detects pickup and drop zones from pincode or GPS coordinates.
   * 2. Derives RouteType (INTRA_ZONE if pickupZoneId === dropZoneId, else INTER_ZONE).
   * 3. Calculates volumetric and chargeable weight.
   * 4. Fetches explicit zone-to-zone RateCard for (pickupZoneId, dropZoneId, orderType).
   * 5. Computes Base Fare, Excess Weight Fare, and COD Surcharge.
   * 6. Returns itemized price breakdown without persisting order.
   */
  static async calculateQuote(input: CalculateQuoteInput): Promise<QuoteBreakdown> {
    const {
      length,
      breadth,
      height,
      actualWeight,
      orderType,
      paymentType,
      orderValue = 0,
      pickupPincode,
      pickupLat,
      pickupLng,
      dropPincode,
      dropLat,
      dropLng,
    } = input;

    // 1. Calculate Weights
    const volumetricWeight = this.calculateVolumetricWeight(length, breadth, height);
    const chargeableWeight = this.calculateChargeableWeight(actualWeight, volumetricWeight);
    const isVolumetricHigher = volumetricWeight > actualWeight;

    // 2. Zone Detection
    const pickupZone = await ZoneService.resolveZone({
      pincode: pickupPincode,
      lat: pickupLat,
      lng: pickupLng,
    });

    const dropZone = await ZoneService.resolveZone({
      pincode: dropPincode,
      lat: dropLat,
      lng: dropLng,
    });

    if (!pickupZone || !dropZone) {
      throw new Error('Could not resolve pickup or drop zone for the specified pincode/coordinates');
    }

    const routeType = ZoneService.determineRouteType(pickupZone.id, dropZone.id);

    // 3. Dynamic Zone-to-Zone Rate Card Lookup
    let rateCard = await prisma.rateCard.findUnique({
      where: {
        pickupZoneId_dropZoneId_orderType: {
          pickupZoneId: pickupZone.id,
          dropZoneId: dropZone.id,
          orderType,
        },
      },
    });

    // Fallback: try finding any active rate card for pickupZone & orderType
    if (!rateCard) {
      rateCard = await prisma.rateCard.findFirst({
        where: {
          pickupZoneId: pickupZone.id,
          orderType,
          isActive: true,
        },
      });
    }

    // Default rate parameters if no specific rate card is configured yet
    const baseWeightKg = rateCard?.baseWeightKg ?? (orderType === OrderType.B2B ? 5.0 : 1.0);
    const basePrice = rateCard?.basePrice ?? (orderType === OrderType.B2B ? 150.0 : (routeType === RouteType.INTRA_ZONE ? 50.0 : 100.0));
    const perKgPrice = rateCard?.perKgPrice ?? (orderType === OrderType.B2B ? 15.0 : 25.0);
    const codFlatFee = rateCard?.codFlatFee ?? (orderType === OrderType.B2B ? 50.0 : 20.0);
    const codPercentage = rateCard?.codPercentage ?? (orderType === OrderType.B2B ? 1.5 : 2.0);

    // 4. Base & Excess Weight Fare Calculation
    const excessWeightKg = Math.max(0, Math.round((chargeableWeight - baseWeightKg) * 100) / 100);
    const weightFare = Math.round(excessWeightKg * perKgPrice * 100) / 100;
    const baseFare = basePrice;

    // 5. COD Surcharge Calculation
    let codFare = 0;
    let codCalculationNote = 'No COD surcharge for Prepaid orders';

    if (paymentType === PaymentType.COD) {
      const percentageFee = (orderValue * codPercentage) / 100;
      const computedCodFee = codFlatFee + percentageFee;
      codFare = Math.round(computedCodFee * 100) / 100;
      codCalculationNote = `Flat: ₹${codFlatFee.toFixed(2)} + ${codPercentage}% of ₹${orderValue.toFixed(2)}`;
    }

    // 6. Subtotal & Total
    const subtotal = Math.round((baseFare + weightFare + codFare) * 100) / 100;
    const taxAmount = 0;
    const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

    // 7. Distance & Travel Time Estimation if coordinates provided
    let estimatedDistanceKm: number | undefined;
    let estimatedDurationMinutes: number | undefined;

    if (pickupLat && pickupLng && dropLat && dropLng) {
      estimatedDistanceKm = calculateHaversineDistance(pickupLat, pickupLng, dropLat, dropLng);
      estimatedDurationMinutes = estimateTravelTimeMinutes(estimatedDistanceKm);
    }

    return {
      volumetricWeight,
      actualWeight,
      chargeableWeight,
      isVolumetricHigher,
      orderType,
      paymentType,
      routeType,
      pickupZone: { id: pickupZone.id, name: pickupZone.name, code: pickupZone.code },
      dropZone: { id: dropZone.id, name: dropZone.name, code: dropZone.code },
      baseWeightKg,
      baseFare,
      excessWeightKg,
      perKgRate: perKgPrice,
      weightFare,
      codFare,
      codCalculationNote,
      subtotal,
      taxAmount,
      totalAmount,
      estimatedDistanceKm,
      estimatedDurationMinutes,
    };
  }
}
