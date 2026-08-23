export type Role = 'ADMIN' | 'CUSTOMER' | 'AGENT';

export type AgentStatus = 'AVAILABLE' | 'BUSY' | 'OFFLINE';

export type OrderType = 'B2B' | 'B2C';

export type PaymentType = 'PREPAID' | 'COD';

export type RouteType = 'INTRA_ZONE' | 'INTER_ZONE';

export type OrderStatusType =
  | 'CREATED'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'RESCHEDULED'
  | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  phone?: string;
}

export interface Agent extends User {
  isAvailable?: boolean;
  status?: AgentStatus;
}

export interface Zone {
  id: string;
  name: string;
  code: string;
  description?: string;
  active: boolean;
}

export interface Address {
  id: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
}

export interface RateCard {
  id: string;
  pickupZoneId: string;
  pickupZone: Zone;
  dropZoneId: string;
  dropZone: Zone;
  orderType: OrderType;
  baseWeightKg: number;
  basePrice: number;
  perKgPrice: number;
  codFlatFee: number;
  codPercentage: number;
  isActive: boolean;
}

export interface TrackingEvent {
  id: string;
  fromStatus?: OrderStatusType;
  toStatus: OrderStatusType;
  actorId?: string;
  actorRole: Role;
  actorName: string;
  remarks?: string;
  locationLat?: number;
  locationLng?: number;
  createdAt: string;
}

export interface Order {
  id: string;
  trackingNumber: string;
  customerId: string;
  customer?: User;
  agentId?: string;
  agent?: User;
  orderType: OrderType;
  paymentType: PaymentType;
  orderValue: number;
  declaredContent?: string;

  length: number;
  breadth: number;
  height: number;
  actualWeight: number;
  volumetricWeight: number;
  chargeableWeight: number;

  pickupAddress: Address;
  pickupZone?: Zone;
  dropAddress: Address;
  dropZone?: Zone;

  routeType: RouteType;
  baseFare: number;
  weightFare: number;
  codFare: number;
  taxAmount: number;
  totalAmount: number;

  status: OrderStatusType;
  assignedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  failedAt?: string;
  rescheduledAt?: string;
  scheduledDeliveryDate?: string;
  rescheduleReason?: string;
  rescheduleSlot?: string;
  failureReason?: string;
  failureNotes?: string;
  deliveryNotes?: string;

  trackingEvents?: TrackingEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface QuoteBreakdown {
  volumetricWeight: number;
  actualWeight: number;
  chargeableWeight: number;
  isVolumetricHigher: boolean;
  orderType: OrderType;
  paymentType: PaymentType;
  routeType: RouteType;
  pickupZone: { id: string; name: string; code: string };
  dropZone: { id: string; name: string; code: string };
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

export interface AuditLog {
  id: string;
  actorId: string;
  actor?: User;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}
