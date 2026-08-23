import { Role, AgentStatus, OrderType, PaymentType, RouteType, OrderStatus, NotificationChannel } from '@prisma/client';

export interface UserJWTPayload {
  userId: string;
  email: string;
  role: Role;
  name: string;
}

export interface AddressInput {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
}

export interface CalculateQuoteInput {
  length: number; // in cm
  breadth: number; // in cm
  height: number; // in cm
  actualWeight: number; // in kg
  orderType: OrderType; // 'B2B' | 'B2C'
  paymentType: PaymentType; // 'PREPAID' | 'COD'
  orderValue?: number;
  pickupPincode: string;
  pickupLat?: number;
  pickupLng?: number;
  dropPincode: string;
  dropLat?: number;
  dropLng?: number;
}

export interface CreateOrderInput extends CalculateQuoteInput {
  pickupAddress: AddressInput;
  dropAddress: AddressInput;
  declaredContent?: string;
}

export interface QuoteBreakdown {
  volumetricWeight: number;
  actualWeight: number;
  chargeableWeight: number;
  isVolumetricHigher: boolean;
  orderType: OrderType;
  paymentType: PaymentType;
  routeType: RouteType;
  pickupZone: {
    id: string;
    name: string;
    code: string;
  };
  dropZone: {
    id: string;
    name: string;
    code: string;
  };
  baseWeightKg: number;
  baseFare: number;
  excessWeightKg: number;
  perKgRate: number;
  weightFare: number;
  codFare: number;
  codCalculationNote?: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  estimatedDistanceKm?: number;
  estimatedDurationMinutes?: number;
}

export interface AgentAssignmentScore {
  agentId: string;
  agentName: string;
  agentEmail: string;
  distanceKm: number;
  activeOrdersCount: number;
  isZoneMatch: boolean;
  score: number; // lower score is better
  vehicleType: string;
  rating: number;
}

export interface StatusTransitionPayload {
  toStatus: OrderStatus;
  actorId: string;
  actorRole: Role;
  actorName: string;
  remarks?: string;
  locationLat?: number;
  locationLng?: number;
  failureReason?: string;
  failureNotes?: string;
  deliveryNotes?: string;
}

export interface AdminOverridePayload {
  toStatus: OrderStatus;
  targetAgentId?: string;
  adminId: string;
  adminName: string;
  reason: string;
}

export interface ReschedulePayload {
  scheduledDeliveryDate: string; // ISO date string
  rescheduleSlot: string; // e.g. "09:00 - 12:00", "14:00 - 18:00"
  rescheduleReason: string;
  actorId: string;
  actorRole: Role;
  actorName: string;
}

export interface AuditLogInput {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  metadata?: Record<string, any>;
}
