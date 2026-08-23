# System Design Write-Up — Unthink Last-Mile Delivery Tracker

---

## Overview

Unthink is a full-stack last-mile logistics platform built around four core subsystems: a zone-aware rate calculation engine, a scored agent auto-assignment system, an immutable order state machine, and a multi-channel notification pipeline. Each subsystem is designed to be independently maintainable and fully admin-configurable with zero hardcoded business logic.

---

## 1. Rate Calculation Engine

The pricing engine operates as a pure function: given package dimensions, weights, order type, payment type, and pincode pair — it deterministically returns an itemized fare breakdown. No pricing values are hardcoded; all rates are stored in the `RateCard` table and managed by the admin.

**Zone Detection** is the first step. Each pincode maps to a `ZoneArea` record which belongs to exactly one `Zone`. The system performs two lookups — one for the pickup pincode, one for the drop pincode — and resolves `pickupZoneId` and `dropZoneId`. If either pincode has no zone assignment, the API returns a `422 Unprocessable Entity` with a descriptive error before any pricing is attempted.

**Volumetric Weight** is calculated as `(L × B × H) / 5000`, where dimensions are in centimetres and the divisor 5000 is the standard air/surface freight volumetric factor. The system bills on `max(actualWeight, volumetricWeight)` — the chargeable weight — and records both values on the order for full transparency.

**Rate Card Lookup** uses a composite unique key `(pickupZoneId, dropZoneId, orderType)`. This design allows admins to configure completely independent pricing for each directional zone pair and each order category (B2B vs B2C). `INTRA_ZONE` is derived automatically when `pickupZoneId === dropZoneId`, with no separate route-type column required. For example, Z1→Z1 B2C can be ₹50 flat while Z1→Z2 B2C is ₹100 and Z1→Z2 B2B is ₹80 — all managed through a matrix UI without code changes.

**Fare Formula**: `totalAmount = basePrice + max(0, chargeableWeight − baseWeightKg) × perKgPrice + codFare`. The base price is flat-rate for the first `baseWeightKg` kilograms. Only excess weight beyond that threshold accrues the per-kg rate. For COD orders, the surcharge is `codFlatFee + (orderValue × codPercentage / 100)`.

**Quote vs Create separation**: `POST /orders/quote` runs the full pricing engine and returns an itemized breakdown without touching the database. `POST /orders` then recalculates pricing independently on the server before insertion — the client-submitted price is never trusted.

---

## 2. Zone Detection Approach

Zones are geographically defined via pincode-to-zone mappings stored in the `ZoneArea` table. Each `ZoneArea` record holds a pincode, area name, and optional bounding box coordinates (`latMin`, `latMax`, `lngMin`, `lngMax`) for future map-based zone rendering.

The primary zone detection mechanism is pincode lookup — fast, exact, and operationally familiar (Indian logistics teams manage zones by pincode). Admins add or reassign pincodes via the Zone management UI. This approach handles real-world edge cases cleanly: a pincode that moves zones (area redistribution) only requires a database update, not code changes.

Addresses are stored as a separate `Address` entity with `latitude` and `longitude` fields, enabling Haversine-based distance calculations for agent assignment without requiring map API calls.

---

## 3. Auto-Assignment Logic

The assignment engine uses a scored ranking system rather than a simple nearest-agent lookup. For every auto-assignment request, it:

1. **Filters eligible agents**: Only agents where `isOnline = true`, `status = AVAILABLE`, and `activeOrdersCount < maxCapacity` qualify. `activeOrdersCount` is derived dynamically from live orders in `[ASSIGNED, PICKED_UP, IN_TRANSIT, OUT_FOR_DELIVERY]` status — never from a cached counter that could drift out of sync.

2. **Scores each candidate** using: `score = haversineDistance(agentLocation, pickupLocation) − sameZoneBonus + workloadPenalty`. A same-zone bonus of −3.0 km is applied when the agent's assigned zone matches the pickup zone, favouring local agents who know the area. A workload penalty of +0.5 km per active order discourages overloading high-workload agents. The agent with the **lowest score** wins.

3. **Executes atomically**: The assignment is written inside a Prisma transaction — updating the order's `agentId` + `status = ASSIGNED`, creating a `TrackingEvent`, creating an `AuditLog`, and triggering an email notification — all or nothing.

Manual assignment by admin bypasses scoring and directly assigns the specified agent, also transactionally logged.

---

## 4. Order Status Lifecycle & Failed Delivery Handling

Order status follows a strict directed state machine:

```
CREATED → ASSIGNED → PICKED_UP → IN_TRANSIT → OUT_FOR_DELIVERY → DELIVERED
                                                               ↘ FAILED → RESCHEDULED → ASSIGNED (new attempt)
```

Every status change is recorded as an append-only `TrackingEvent` with `fromStatus`, `toStatus`, actor identity (id, role, name), timestamp, and optional location coordinates. These records are never updated or deleted, providing a permanent, tamper-evident delivery history.

**Admin Override**: Admins may force any status transition (e.g. for operational corrections or testing). Each override must include a written reason, which is stored in both a `TrackingEvent` (visible in the customer timeline) and an `AuditLog` entry (visible only in the admin audit trail). This dual logging ensures customer-facing transparency and internal accountability are maintained independently.

**Failed Delivery Flow**: When an agent marks an order `FAILED`, the system timestamps `failedAt`, records the failure reason, and triggers an email notification prompting the customer to reschedule. On reschedule, the customer selects a new date and time slot. The order transitions to `RESCHEDULED`, the previous agent is unlinked, and auto-assignment runs again to select the best available agent for the new attempt — completing the full retry cycle.

---

## 5. Notification Architecture

The `NotificationService` uses an adapter pattern with two providers: Resend (transactional email, free tier: 3,000 emails/month) and a Mock SMS provider (logs to console, easily swappable with Twilio or MSG91 by implementing the same interface). Every dispatch is recorded in `NotificationLog` with the full payload, provider response, and delivery status — enabling retry and audit without external dashboard dependency.

Notifications are triggered at: order creation, assignment, pickup, in-transit, out for delivery, delivery confirmation, failure, and rescheduling — covering the complete customer journey.
