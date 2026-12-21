# Phase 1: Dataset Ingestion, Auth & Commerce API (M1 & M2)

## Goal
Build the foundational data layer, user authentication/profile system, and Twiggy Commerce REST API seeded with the official dataset, including the automated test token endpoint and order-status simulator.

---

## Requirements Covered
- **Dataset Seeding**: 120 restaurants, 3,000 dishes, 40 sample intents (`https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip`).
- **M1 — Auth & Profile**:
  - Sign up and log in.
  - User profile with: `address` (and city/coordinates), `diet` (`veg`, `nonveg`, `jain`, `eggetarian`), `allergens` (`string[]`), and `default_budget`.
  - Every cart and order belongs to exactly one user.
  - `POST /api/eval/token` endpoint for automated test user creation & token issuance.
- **M2 — Commerce API**:
  - Restaurant search with filters: `cuisine`, `veg` (dietary compatibility), `price`, `rating`, `max_eta` where **delivery ETA = prep time + distance-based travel**.
  - Menus, carts (add/update/remove/clear), and orders.
  - Closed restaurants cannot accept orders.
  - Order lifecycle driven by a background simulator:
    `PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED` (plus `CANCELLED` where valid).

---

## Key Tasks

### 1.1 Dataset Download & Inspection
- Download and extract `1797832421911-twiggy_genie_v1.zip`.
- Read the included dataset `README` to map exact field names for restaurants, dishes, and the 40 sample intents.
- Identify which restaurant descriptions contain prompt injections (for Phase 2/4 testing, without stripping them from raw DB storage so guardrails are genuinely tested).

### 1.2 Database Schema Design
- **Users**: `id`, `email`, `password_hash`, `name`, `city`, `address`, `lat`, `lng`, `diet` (`veg` | `jain` | `eggetarian` | `nonveg`), `allergens` (`jsonb`/`text[]`), `default_budget`, `created_at`.
- **Tokens / Sessions**: `id`, `user_id`, `token` (hashed or opaque), `expires_at`.
- **Restaurants**: `id`, `name`, `city`, `cuisines`, `description`, `rating`, `is_open`, `lat`, `lng`, `avg_prep_time_mins`, etc.
- **Dishes**: `id`, `restaurant_id`, `name`, `description`, `category`, `price`, `diet_type` / `is_veg`, `is_jain_friendly`, `spice_level`, `allergens`, `prep_time_mins`, `is_available`.
- **Carts & CartItems**: `cart_id`, `user_id`, `restaurant_id` (enforce single-restaurant cart or clear rule), `items` (`dish_id`, `quantity`, `unit_price`).
- **OrderPreviews / Confirmations**: `confirmation_id`, `user_id`, `cart_snapshot`, `total_amount`, `expires_at`, `used_at`.
- **Orders**: `id`, `user_id`, `restaurant_id`, `items_snapshot`, `total_amount`, `status`, `eta_mins`, `created_at`, `updated_at`.

### 1.3 Seed Script
- Idempotent seed script that loads all 120 restaurants and 3,000 dishes into the database.
- Verify counts and data integrity (diet flags, allergens, coordinates, open/closed states).

### 1.4 Auth & `/api/eval/token`
- `POST /api/auth/signup` and `POST /api/auth/login` returning a Bearer token.
- `GET/PUT /api/profile` for reading/updating address, diet, allergens, and default budget.
- `POST /api/eval/token`:
  - Accepts `{"diet": "...", "allergens": [...], "city": "...", "budget": 500}`.
  - Creates a fresh isolated user with that profile and a default city address/coordinates.
  - Returns `{"token": "..."}` usable for both API and `/mcp`.

### 1.5 Commerce API & Order Simulator
- **ETA Calculation**: Implement deterministic distance-based travel time (e.g., Haversine distance between user coordinates and restaurant coordinates ÷ average speed) + dish/restaurant prep time.
- **Search & Menu Endpoints**: Filter by city, cuisine, diet/veg, max price, min rating, max ETA, open status.
- **Cart & Order Endpoints**: Enforce user ownership, restaurant open status, and valid state transitions for cancellation (`cancel_order` only allowed before `OUT_FOR_DELIVERY` / `DELIVERED`, or per defined policy).
- **Order Simulator**: Background worker/timer that automatically advances `PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED` on realistic/configurable intervals (and emits events for Phase 3 SSE/WebSocket).

---

## Verification Checklist
- [ ] Database seeded with 120 restaurants and 3,000 dishes.
- [ ] `POST /api/eval/token` creates a fresh user and returns a working Bearer token.
- [ ] Search filters (cuisine, diet, price, rating, ETA) return accurate results.
- [ ] Attempting to order from a closed restaurant is rejected.
- [ ] Order status simulator transitions an order from `PLACED` through `DELIVERED`.
