# Unthink — Last-Mile Delivery Tracker

A production-quality, full-stack last-mile logistics platform with zone-based pricing, intelligent agent auto-assignment, immutable order tracking, and multi-channel notifications.

---

## The deployment of backend and frontend is done on render the frontend URL is https://last-mile-delivery-frontend.onrender.com
## backend URL is https://last-mile-delivery-tracker-zi13.onrender.com
## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL via Prisma ORM |
| Auth | JWT (Role-based: ADMIN / CUSTOMER / AGENT) |
| Frontend | React 18, Vite, TypeScript |
| Email | Resend API (free tier) |
| SMS | Pluggable Mock Provider (swap with Twilio/MSG91) |
| Testing | Vitest (unit tests for Rate Engine, Assignment, State Machine) |

---

## Setup Guide

### Prerequisites
- Node.js >= 18
- Docker (recommended for PostgreSQL) OR a PostgreSQL 15+ instance

### 1. Clone & Install

```bash
git clone <repo-url>
cd Unthink

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 2. Start PostgreSQL (Docker)

```bash
docker run -d \
  --name unthink-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=lastmile_tracker \
  -p 5432:5432 \
  --restart unless-stopped \
  postgres:16-alpine
```

### 3. Configure Environment

```bash
cd backend
cp .env.example .env
# Edit .env: set DATABASE_URL, JWT_SECRET, RESEND_API_KEY
```

### 4. Run Database Migrations & Seed

```bash
cd backend

# Create all tables
npx prisma migrate dev --name init

# Seed demo data (zones, rate cards, users, orders)
npx prisma db seed
```

### 5. Start the Application

```bash
# Terminal 1 — Backend (port 5000)
cd backend && npm run dev

# Terminal 2 — Frontend (port 5173)
cd frontend && npm run dev
```

Open **http://localhost:5173**

---

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@unthink.com` | `Password123!` |
| Customer | `sarah.smith@gmail.com` | `Password123!` |
| Agent | `agent.mike@unthink.com` | `Password123!` |

---

## API Documentation

Base URL: `http://localhost:5000/api`

All protected routes require: `Authorization: Bearer <token>`

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register new user |
| POST | `/auth/login` | Public | Login, returns JWT |
| GET | `/auth/me` | Any | Get current user profile |

### Orders

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/orders/quote` | Any | Calculate pricing without creating order |
| POST | `/orders` | Customer/Admin | Create new shipment order |
| GET | `/orders` | Admin/Agent | List all orders (filterable by status/zone/agent) |
| GET | `/orders/:id` | Any | Get order + tracking timeline |
| PATCH | `/orders/:id/status` | Agent/Admin | Advance order status |
| POST | `/orders/:id/auto-assign` | Admin | Trigger Haversine auto-assignment |
| POST | `/orders/:id/assign` | Admin | Manual agent assignment |
| POST | `/orders/:id/admin-override` | Admin | Override any status + AuditLog |
| POST | `/orders/:id/reschedule` | Customer/Admin | Reschedule failed delivery |

### Zones

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/zones` | Any | List all zones with pincodes |
| POST | `/zones` | Admin | Create zone |
| POST | `/zones/:id/areas` | Admin | Add pincode/area to zone |

### Rate Cards

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/rate-cards` | Any | List all zone-to-zone rate cards |
| POST | `/rate-cards` | Admin | Create or update rate card |

### Agents

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/agents` | Admin | List all agents with workload |
| PATCH | `/agents/status` | Agent | Update own online/availability status |

### Audit Logs

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/audit-logs` | Admin | Query immutable audit history |

---

## Database Schema

```
User (id, email, password, name, phone, role[ADMIN|CUSTOMER|AGENT])
  └── AgentProfile (userId, currentLat, currentLng, isOnline, status, assignedZoneId, maxCapacity)

Zone (id, code, name, description, active)
  └── ZoneArea (zoneId, pincode, areaName, latMin, latMax, lngMin, lngMax)

Address (id, line1, line2, city, state, pincode, latitude, longitude)

RateCard (id, pickupZoneId, dropZoneId, orderType[B2B|B2C],
          baseWeightKg, basePrice, perKgPrice, codFlatFee, codPercentage)
  UNIQUE: (pickupZoneId, dropZoneId, orderType)

Order (id, trackingNumber, customerId, agentId,
       orderType, paymentType, orderValue, declaredContent,
       length, breadth, height, actualWeight, volumetricWeight, chargeableWeight,
       pickupAddressId, pickupZoneId, dropAddressId, dropZoneId,
       routeType[INTRA_ZONE|INTER_ZONE],
       baseFare, weightFare, codFare, totalAmount,
       status[CREATED|ASSIGNED|PICKED_UP|IN_TRANSIT|OUT_FOR_DELIVERY|DELIVERED|FAILED|RESCHEDULED|CANCELLED],
       failureReason, scheduledDeliveryDate, rescheduleSlot)

TrackingEvent (id, orderId, fromStatus, toStatus, actorId, actorRole, actorName, remarks, createdAt)
  — Append-only, never updated

AuditLog (id, actorId, action, entityType, entityId, reason, metadata, createdAt)
  — Immutable admin action log

NotificationLog (id, orderId, recipient, channel, eventType, subject, content, status)
```

---

## Rate Calculation Logic

### Step 1 — Zone Detection
Pickup and drop pincodes are looked up in `ZoneArea` table. Each pincode maps to exactly one zone. If no zone is found, a 422 error is returned.

### Step 2 — Volumetric Weight
```
volumetricWeight = (length × breadth × height) / 5000  [kg]
chargeableWeight = max(actualWeight, volumetricWeight)
```

### Step 3 — Rate Card Lookup
The system selects the rate card matching `(pickupZoneId, dropZoneId, orderType)`:
- Same zone → `routeType = INTRA_ZONE`
- Different zones → `routeType = INTER_ZONE`

### Step 4 — Fare Calculation
```
baseFare    = rateCard.basePrice
excessKg    = max(0, chargeableWeight - rateCard.baseWeightKg)
weightFare  = excessKg × rateCard.perKgPrice

COD surcharge (if paymentType === COD):
  codFare   = rateCard.codFlatFee + (orderValue × rateCard.codPercentage / 100)

totalAmount = baseFare + weightFare + codFare
```

### Design Decision
The base price covers up to `baseWeightKg`. Only weight exceeding that threshold is billed per kg. This models standard courier pricing where the first 500g or 1kg is flat-rate.

All rates are admin-configurable via the Rate Card Matrix UI — **zero hardcoded values** in the codebase.

---

## Running Tests

```bash
cd backend
npm test
```

**11 unit tests** across 3 test suites:
- `rateEngine.test.ts` — 7 tests (volumetric weight, B2C/B2B, COD surcharge, missing rate card)
- `assignment.test.ts` — 1 test (Haversine scoring, zone bonus, capacity filtering)
- `stateMachine.test.ts` — 3 tests (valid transitions, illegal transitions, admin override)

---

## Project Structure

```
Unthink/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Full DB schema with indexes
│   │   ├── seed.ts                # Demo data seeder
│   │   └── migrations/            # Prisma migration files
│   └── src/
│       ├── controllers/           # HTTP request handlers
│       ├── services/
│       │   ├── rateEngine.service.ts       # Zone detection + pricing
│       │   ├── assignment.service.ts       # Haversine auto-assignment
│       │   ├── orderStateMachine.service.ts # Status lifecycle + admin override
│       │   ├── notification.service.ts     # Resend email + mock SMS
│       │   ├── audit.service.ts            # Immutable audit log writer
│       │   └── zone.service.ts             # Zone lookup helpers
│       ├── routes/                # Express router definitions
│       ├── middleware/            # Auth, error handler, validation
│       ├── tests/                 # Vitest unit tests
│       └── types/                 # Shared TypeScript interfaces
└── frontend/
    └── src/
        ├── components/
        │   ├── Navbar.tsx
        │   ├── TrackingView.tsx        # Live tracking + timeline
        │   ├── AdminDashboard.tsx      # Rate cards + audit logs + order mgmt
        │   ├── AgentPortal.tsx         # Agent dispatch console
        │   ├── RateCalculatorModal.tsx # Quote estimator (no order created)
        │   ├── OrderCreateModal.tsx    # Full order creation flow
        │   └── AuthModal.tsx           # Login + 1-click role switcher
        ├── api.ts                 # Axios API client
        └── types.ts               # Shared TypeScript types
```
