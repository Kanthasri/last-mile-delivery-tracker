import { PrismaClient, Role, AgentStatus, OrderType, PaymentType, RouteType, OrderStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding for Unthink Last-Mile Delivery Platform...');

  // 1. Clean existing records in reverse dependency order
  await prisma.notificationLog.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.trackingEvent.deleteMany();
  await prisma.order.deleteMany();
  await prisma.address.deleteMany();
  await prisma.rateCard.deleteMany();
  await prisma.zoneArea.deleteMany();
  await prisma.agentProfile.deleteMany();
  await prisma.zone.deleteMany();
  await prisma.user.deleteMany();

  console.log('🧹 Cleaned existing database records.');

  const hashedPassword = await bcrypt.hash('Password123!', 10);

  // 2. Seed Users
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@unthink.com',
      name: 'Operations Admin',
      password: hashedPassword,
      phone: '+919876543210',
      role: Role.ADMIN,
    },
  });

  const customerB2B = await prisma.user.create({
    data: {
      email: 'logistics@techcorp.com',
      name: 'TechCorp Logistics (B2B)',
      password: hashedPassword,
      phone: '+919876543211',
      role: Role.CUSTOMER,
    },
  });

  const customerB2C = await prisma.user.create({
    data: {
      email: 'sarah.smith@gmail.com',
      name: 'Sarah Smith (B2C)',
      password: hashedPassword,
      phone: '+919876543212',
      role: Role.CUSTOMER,
    },
  });

  // Seed Delivery Agents
  const agent1User = await prisma.user.create({
    data: {
      email: 'agent.mike@unthink.com',
      name: 'Mike Johnson',
      password: hashedPassword,
      phone: '+919876543213',
      role: Role.AGENT,
    },
  });

  const agent2User = await prisma.user.create({
    data: {
      email: 'agent.emily@unthink.com',
      name: 'Emily Chen',
      password: hashedPassword,
      phone: '+919876543214',
      role: Role.AGENT,
    },
  });

  const agent3User = await prisma.user.create({
    data: {
      email: 'agent.carlos@unthink.com',
      name: 'Carlos Rodriguez',
      password: hashedPassword,
      phone: '+919876543215',
      role: Role.AGENT,
    },
  });

  console.log('👤 Created Admin, Customer, and Agent accounts.');

  // 3. Seed Zones & Pincodes
  const zoneZ1 = await prisma.zone.create({
    data: {
      name: 'South Metro Hub',
      code: 'Z1',
      description: 'Downtown, Business District, Financial Hub',
      active: true,
      areas: {
        create: [
          { pincode: '560001', areaName: 'MG Road / Brigade Road', latMin: 12.96, latMax: 12.98, lngMin: 77.60, lngMax: 77.62 },
          { pincode: '560004', areaName: 'Basavanagudi', latMin: 12.93, latMax: 12.95, lngMin: 77.56, lngMax: 77.58 },
          { pincode: '560025', areaName: 'Richmond Town', latMin: 12.95, latMax: 12.97, lngMin: 77.59, lngMax: 77.61 },
        ],
      },
    },
  });

  const zoneZ2 = await prisma.zone.create({
    data: {
      name: 'North Metro Corridor',
      code: 'Z2',
      description: 'Commercial & Tech Hub, Indiranagar, Koramangala',
      active: true,
      areas: {
        create: [
          { pincode: '560034', areaName: 'Koramangala 4th Block', latMin: 12.92, latMax: 12.94, lngMin: 77.61, lngMax: 77.64 },
          { pincode: '560038', areaName: 'Indiranagar 100ft Road', latMin: 12.97, latMax: 12.99, lngMin: 77.63, lngMax: 77.65 },
          { pincode: '560095', areaName: 'Koramangala Industrial Layout', latMin: 12.91, latMax: 12.93, lngMin: 77.62, lngMax: 77.64 },
        ],
      },
    },
  });

  const zoneZ3 = await prisma.zone.create({
    data: {
      name: 'Suburban East Logistics Park',
      code: 'Z3',
      description: 'Whitefield, Electronic City, Warehousing District',
      active: true,
      areas: {
        create: [
          { pincode: '560066', areaName: 'Whitefield Main Road', latMin: 12.96, latMax: 12.99, lngMin: 77.74, lngMax: 77.76 },
          { pincode: '560100', areaName: 'Electronic City Phase 1', latMin: 12.83, latMax: 12.86, lngMin: 77.66, lngMax: 77.69 },
        ],
      },
    },
  });

  console.log('🗺️ Seeded Zones Z1, Z2, Z3 with pincodes.');

  // 4. Seed Agent Profiles
  await prisma.agentProfile.create({
    data: {
      userId: agent1User.id,
      currentLat: 12.9716,
      currentLng: 77.5946,
      isOnline: true,
      status: AgentStatus.AVAILABLE,
      assignedZoneId: zoneZ1.id,
      maxCapacity: 5,
      vehicleType: 'CARGO_BIKE',
      rating: 4.9,
    },
  });

  await prisma.agentProfile.create({
    data: {
      userId: agent2User.id,
      currentLat: 12.9352,
      currentLng: 77.6245,
      isOnline: true,
      status: AgentStatus.AVAILABLE,
      assignedZoneId: zoneZ2.id,
      maxCapacity: 6,
      vehicleType: 'EV_VAN',
      rating: 4.8,
    },
  });

  await prisma.agentProfile.create({
    data: {
      userId: agent3User.id,
      currentLat: 12.9698,
      currentLng: 77.7500,
      isOnline: true,
      status: AgentStatus.AVAILABLE,
      assignedZoneId: zoneZ3.id,
      maxCapacity: 8,
      vehicleType: 'HEAVY_VAN',
      rating: 4.7,
    },
  });

  console.log('🛵 Seeded Agent Profiles with live GPS coordinates.');

  // 5. Seed Explicit Zone-to-Zone Rate Cards (Pickup Zone -> Drop Zone -> B2C / B2B)
  await prisma.rateCard.createMany({
    data: [
      // Intra-zone Z1 -> Z1
      { pickupZoneId: zoneZ1.id, dropZoneId: zoneZ1.id, orderType: OrderType.B2C, baseWeightKg: 1.0, basePrice: 50.0, perKgPrice: 15.0, codFlatFee: 20.0, codPercentage: 1.5 },
      { pickupZoneId: zoneZ1.id, dropZoneId: zoneZ1.id, orderType: OrderType.B2B, baseWeightKg: 5.0, basePrice: 120.0, perKgPrice: 10.0, codFlatFee: 50.0, codPercentage: 1.0 },

      // Inter-zone Z1 -> Z2
      { pickupZoneId: zoneZ1.id, dropZoneId: zoneZ2.id, orderType: OrderType.B2C, baseWeightKg: 1.0, basePrice: 100.0, perKgPrice: 20.0, codFlatFee: 25.0, codPercentage: 2.0 },
      { pickupZoneId: zoneZ1.id, dropZoneId: zoneZ2.id, orderType: OrderType.B2B, baseWeightKg: 5.0, basePrice: 180.0, perKgPrice: 15.0, codFlatFee: 60.0, codPercentage: 1.2 },

      // Inter-zone Z1 -> Z3
      { pickupZoneId: zoneZ1.id, dropZoneId: zoneZ3.id, orderType: OrderType.B2C, baseWeightKg: 1.0, basePrice: 130.0, perKgPrice: 25.0, codFlatFee: 30.0, codPercentage: 2.5 },
      { pickupZoneId: zoneZ1.id, dropZoneId: zoneZ3.id, orderType: OrderType.B2B, baseWeightKg: 5.0, basePrice: 220.0, perKgPrice: 18.0, codFlatFee: 75.0, codPercentage: 1.5 },

      // Intra-zone Z2 -> Z2
      { pickupZoneId: zoneZ2.id, dropZoneId: zoneZ2.id, orderType: OrderType.B2C, baseWeightKg: 1.0, basePrice: 55.0, perKgPrice: 15.0, codFlatFee: 20.0, codPercentage: 1.5 },
      { pickupZoneId: zoneZ2.id, dropZoneId: zoneZ2.id, orderType: OrderType.B2B, baseWeightKg: 5.0, basePrice: 130.0, perKgPrice: 10.0, codFlatFee: 50.0, codPercentage: 1.0 },

      // Inter-zone Z2 -> Z1
      { pickupZoneId: zoneZ2.id, dropZoneId: zoneZ1.id, orderType: OrderType.B2C, baseWeightKg: 1.0, basePrice: 95.0, perKgPrice: 20.0, codFlatFee: 25.0, codPercentage: 2.0 },
      { pickupZoneId: zoneZ2.id, dropZoneId: zoneZ1.id, orderType: OrderType.B2B, baseWeightKg: 5.0, basePrice: 175.0, perKgPrice: 15.0, codFlatFee: 60.0, codPercentage: 1.2 },

      // Inter-zone Z2 -> Z3
      { pickupZoneId: zoneZ2.id, dropZoneId: zoneZ3.id, orderType: OrderType.B2C, baseWeightKg: 1.0, basePrice: 115.0, perKgPrice: 22.0, codFlatFee: 25.0, codPercentage: 2.0 },
      { pickupZoneId: zoneZ2.id, dropZoneId: zoneZ3.id, orderType: OrderType.B2B, baseWeightKg: 5.0, basePrice: 200.0, perKgPrice: 16.0, codFlatFee: 70.0, codPercentage: 1.4 },

      // Intra-zone Z3 -> Z3
      { pickupZoneId: zoneZ3.id, dropZoneId: zoneZ3.id, orderType: OrderType.B2C, baseWeightKg: 1.0, basePrice: 60.0, perKgPrice: 15.0, codFlatFee: 20.0, codPercentage: 1.5 },
      { pickupZoneId: zoneZ3.id, dropZoneId: zoneZ3.id, orderType: OrderType.B2B, baseWeightKg: 5.0, basePrice: 140.0, perKgPrice: 12.0, codFlatFee: 50.0, codPercentage: 1.0 },
    ],
  });

  console.log('💳 Seeded explicit Zone-to-Zone RateCards for B2C & B2B (Z1->Z1, Z1->Z2, Z1->Z3, etc.).');

  // 6. Seed Address Records & Orders
  const addr1 = await prisma.address.create({
    data: { line1: '100 MG Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560001', latitude: 12.9716, longitude: 77.5946 },
  });
  const addr2 = await prisma.address.create({
    data: { line1: '45 Richmond Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560025', latitude: 12.9600, longitude: 77.6000 },
  });
  const addr3 = await prisma.address.create({
    data: { line1: '789 100ft Road, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', latitude: 12.9780, longitude: 77.6400 },
  });
  const addr4 = await prisma.address.create({
    data: { line1: 'ITPL Main Road, Whitefield', city: 'Bengaluru', state: 'Karnataka', pincode: '560066', latitude: 12.9800, longitude: 77.7500 },
  });

  // Order 1: Delivered B2C Intra-Zone (Z1 -> Z1)
  const order1 = await prisma.order.create({
    data: {
      trackingNumber: 'UNT-2026-DELIV01',
      customerId: customerB2C.id,
      agentId: agent1User.id,
      orderType: OrderType.B2C,
      paymentType: PaymentType.PREPAID,
      orderValue: 1500.0,
      declaredContent: 'Wireless Headphones & Accessories',
      length: 25.0,
      breadth: 20.0,
      height: 15.0,
      actualWeight: 1.2,
      volumetricWeight: 1.5,
      chargeableWeight: 1.5,
      pickupAddressId: addr1.id,
      pickupZoneId: zoneZ1.id,
      dropAddressId: addr2.id,
      dropZoneId: zoneZ1.id,
      routeType: RouteType.INTRA_ZONE,
      baseFare: 50.0,
      weightFare: 7.5,
      codFare: 0.0,
      totalAmount: 57.5,
      status: OrderStatus.DELIVERED,
      assignedAt: new Date(Date.now() - 3600000 * 5),
      pickedUpAt: new Date(Date.now() - 3600000 * 4),
      deliveredAt: new Date(Date.now() - 3600000 * 1),
      deliveryNotes: 'Handed directly to recipient at front desk.',
    },
  });

  await prisma.trackingEvent.createMany({
    data: [
      { orderId: order1.id, fromStatus: null, toStatus: OrderStatus.CREATED, actorId: customerB2C.id, actorRole: Role.CUSTOMER, actorName: customerB2C.name, remarks: 'Order booked online', createdAt: new Date(Date.now() - 3600000 * 6) },
      { orderId: order1.id, fromStatus: OrderStatus.CREATED, toStatus: OrderStatus.ASSIGNED, actorId: adminUser.id, actorRole: Role.ADMIN, actorName: 'Auto-Assigner', remarks: 'Assigned to Mike Johnson', createdAt: new Date(Date.now() - 3600000 * 5) },
      { orderId: order1.id, fromStatus: OrderStatus.ASSIGNED, toStatus: OrderStatus.PICKED_UP, actorId: agent1User.id, actorRole: Role.AGENT, actorName: agent1User.name, remarks: 'Picked up from sender', createdAt: new Date(Date.now() - 3600000 * 4) },
      { orderId: order1.id, fromStatus: OrderStatus.PICKED_UP, toStatus: OrderStatus.OUT_FOR_DELIVERY, actorId: agent1User.id, actorRole: Role.AGENT, actorName: agent1User.name, remarks: 'Out for delivery', createdAt: new Date(Date.now() - 3600000 * 2) },
      { orderId: order1.id, fromStatus: OrderStatus.OUT_FOR_DELIVERY, toStatus: OrderStatus.DELIVERED, actorId: agent1User.id, actorRole: Role.AGENT, actorName: agent1User.name, remarks: 'Package delivered successfully', createdAt: new Date(Date.now() - 3600000 * 1) },
    ],
  });

  // Order 2: Out for Delivery B2B COD Inter-Zone (Z1 -> Z2)
  const order2 = await prisma.order.create({
    data: {
      trackingNumber: 'UNT-2026-OUTDEL02',
      customerId: customerB2B.id,
      agentId: agent2User.id,
      orderType: OrderType.B2B,
      paymentType: PaymentType.COD,
      orderValue: 12000.0,
      declaredContent: 'Enterprise Server Modules',
      length: 40.0,
      breadth: 30.0,
      height: 25.0,
      actualWeight: 8.0,
      volumetricWeight: 6.0,
      chargeableWeight: 8.0,
      pickupAddressId: addr1.id,
      pickupZoneId: zoneZ1.id,
      dropAddressId: addr3.id,
      dropZoneId: zoneZ2.id,
      routeType: RouteType.INTER_ZONE,
      baseFare: 180.0,
      weightFare: 45.0, // (8-5)*15 = 45
      codFare: 204.0, // 60 + 1.2% of 12000 = 204
      totalAmount: 429.0,
      status: OrderStatus.OUT_FOR_DELIVERY,
      assignedAt: new Date(Date.now() - 3600000 * 3),
      pickedUpAt: new Date(Date.now() - 3600000 * 2),
    },
  });

  await prisma.trackingEvent.createMany({
    data: [
      { orderId: order2.id, fromStatus: null, toStatus: OrderStatus.CREATED, actorId: customerB2B.id, actorRole: Role.CUSTOMER, actorName: customerB2B.name, remarks: 'B2B order created', createdAt: new Date(Date.now() - 3600000 * 4) },
      { orderId: order2.id, fromStatus: OrderStatus.CREATED, toStatus: OrderStatus.ASSIGNED, actorId: adminUser.id, actorRole: Role.ADMIN, actorName: 'Admin', remarks: 'Assigned to Emily Chen', createdAt: new Date(Date.now() - 3600000 * 3) },
      { orderId: order2.id, fromStatus: OrderStatus.ASSIGNED, toStatus: OrderStatus.OUT_FOR_DELIVERY, actorId: agent2User.id, actorRole: Role.AGENT, actorName: agent2User.name, remarks: 'En route for delivery', createdAt: new Date(Date.now() - 3600000 * 1) },
    ],
  });

  // Order 3: Failed Order (Ready for Reschedule test)
  const order3 = await prisma.order.create({
    data: {
      trackingNumber: 'UNT-2026-FAIL003',
      customerId: customerB2C.id,
      agentId: agent3User.id,
      orderType: OrderType.B2C,
      paymentType: PaymentType.COD,
      orderValue: 2500.0,
      declaredContent: 'Home Lighting Equipment',
      length: 50.0,
      breadth: 40.0,
      height: 30.0,
      actualWeight: 3.5,
      volumetricWeight: 12.0,
      chargeableWeight: 12.0,
      pickupAddressId: addr2.id,
      pickupZoneId: zoneZ1.id,
      dropAddressId: addr4.id,
      dropZoneId: zoneZ3.id,
      routeType: RouteType.INTER_ZONE,
      baseFare: 130.0,
      weightFare: 275.0, // (12-1)*25 = 275
      codFare: 92.5, // 30 + 2.5% of 2500 = 92.5
      totalAmount: 497.5,
      status: OrderStatus.FAILED,
      failureReason: 'Customer Not Available / Gate Lock Closed',
      failureNotes: 'Attempted buzzer 3 times. Phone unreachable.',
      failedAt: new Date(Date.now() - 3600000 * 2),
    },
  });

  await prisma.trackingEvent.createMany({
    data: [
      { orderId: order3.id, fromStatus: null, toStatus: OrderStatus.CREATED, actorId: customerB2C.id, actorRole: Role.CUSTOMER, actorName: customerB2C.name, remarks: 'Order created', createdAt: new Date(Date.now() - 3600000 * 8) },
      { orderId: order3.id, fromStatus: OrderStatus.CREATED, toStatus: OrderStatus.ASSIGNED, actorId: adminUser.id, actorRole: Role.ADMIN, actorName: 'Admin', remarks: 'Assigned to Carlos Rodriguez', createdAt: new Date(Date.now() - 3600000 * 6) },
      { orderId: order3.id, fromStatus: OrderStatus.ASSIGNED, toStatus: OrderStatus.OUT_FOR_DELIVERY, actorId: agent3User.id, actorRole: Role.AGENT, actorName: agent3User.name, remarks: 'Out for delivery', createdAt: new Date(Date.now() - 3600000 * 3) },
      { orderId: order3.id, fromStatus: OrderStatus.OUT_FOR_DELIVERY, toStatus: OrderStatus.FAILED, actorId: agent3User.id, actorRole: Role.AGENT, actorName: agent3User.name, remarks: 'Delivery attempt failed: Customer Not Available', createdAt: new Date(Date.now() - 3600000 * 2) },
    ],
  });

  // Seed Initial Audit Logs
  await prisma.auditLog.createMany({
    data: [
      { actorId: adminUser.id, action: 'SYSTEM_INITIALIZATION', entityType: 'SYSTEM', entityId: 'SEED', reason: 'Initial database seed completed', metadata: { seededAt: new Date().toISOString() } },
      { actorId: adminUser.id, action: 'RATE_CARD_INITIALIZATION', entityType: 'RATE_CARD', entityId: 'ALL', reason: 'Configured zone-to-zone rate card matrix', metadata: { zoneCount: 3, rateCardCount: 7 } },
    ],
  });

  console.log('📦 Seeded demo orders and AuditLog records.');
  console.log('🎉 Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
