<div align="center">

# ⚽ Order Food with FIFA WC 2026

### A Hyper-Local O2O Food Delivery Platform for the World Cup Experience

*Scan. Order. Eat. Never miss a goal.*

[![Next.js](https://img.shields.io/badge/Next.js_16-App_Router-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_Realtime-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-Mobile--First-06B6D4?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript_5-Strict-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Deno](https://img.shields.io/badge/Deno-Edge_Functions-000000?style=for-the-badge&logo=deno)](https://deno.land/)
[![Status](https://img.shields.io/badge/Status-MVP_Live-16a34a?style=for-the-badge)](#)

</div>

---

## 🌍 The Business Problem

**The scene:** It's 2 AM. Vietnam. A packed café. Hundreds of fans crammed around screens watching the World Cup. The energy is electric — and everyone is hungry.

Traditional delivery apps take 45–60 minutes. Café kitchens are overwhelmed. Waitstaff can't hear orders over the crowd. Food gets cold. Fans miss goals waiting at the counter.

**The solution:** A zero-friction, QR-code-powered O2O (Online-to-Offline) food ordering platform. One scan → full menu → order placed → food delivered to your table in under **30 minutes**, sourced from pre-positioned satellite kitchens (vendors) near every partner café.

No app download. No account creation. No waiting in line. Just scan, tap, and watch the game.

---

## 🎯 Core Features

- **🔗 QR-Driven Entry** — Each café table has a unique QR code. Scanning it deep-links to that café's menu with the table number pre-filled. Zero manual input friction.
- **📡 Supabase Realtime Notifications** — The admin dashboard receives new orders instantly via WebSocket (`postgres_changes` INSERT event), with an **HTML5 Audio API** notification sound that operators must explicitly unlock (respecting browser autoplay policies).
- **🛡️ Role-Based Access Control (RBAC)** — Three distinct roles (`admin`, `food_vendor`, `cafe_owner`) enforced at the Supabase Auth layer via `app_metadata`. Each role sees a different dashboard and can perform different actions.
- **🔒 Zero-Trust Server-Side Pricing** — Frontend prices are *never* trusted. The `create-order` Edge Function re-fetches every price from the database and recalculates the total server-side before writing to Postgres.
- **📍 Geo-Fence Anti-Fraud** — Cafés can optionally register GPS coordinates. The `create-order` function runs a **Haversine distance** calculation server-side and rejects orders placed more than **200 meters** from the café. Cannot be bypassed by the client.
- **⏱️ Rate Limiting** — A per-phone-number cooldown of **3 minutes** (180 seconds) is enforced server-side in the Edge Function, preventing order spam.
- **🍳 Vendor Open/Close Toggle** — Kitchen vendors can flip their availability status in real-time via a Next.js Server Action. Menu items from closed vendors are visually marked as unavailable on the customer menu.
- **🎬 CSS Marquee Banner** — An infinitely scrolling support hotline banner using a pure CSS `animate-marquee` animation on the menu page, providing ambient help visibility without cluttering the UI.
- **⚽ Live Match Schedule** — A dedicated `/matches` page showing the full FIFA WC 2026 fixture list with upcoming/results tabs, a 5-minute manual refresh cooldown, and a persistent floating cart bar so customers can order food without losing their cart state.
- **📊 Paginated Admin Dashboard** — Cursor-based pagination (20 orders/page by `created_at`) with live stats cards for revenue, pending, and confirmed orders — scoped to the logged-in vendor's own data if role is `food_vendor`.

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Customer (Mobile Browser)                    │
│                                                                     │
│  QR Scan → /cafe/{slug}?table={n}                                   │
│      │                                                               │
│      ▼                                                               │
│  ┌─────────────┐    ┌──────────────┐    ┌──────────────────────┐   │
│  │  Menu Page  │───▶│ Checkout Page│───▶│   Success Screen     │   │
│  │  (Supabase  │    │ (Zustand Cart│    │  (/success?order=..) │   │
│  │   anon RLS) │    │  + GeoCheck) │    └──────────────────────┘   │
│  └─────────────┘    └──────┬───────┘                               │
└────────────────────────────┼────────────────────────────────────────┘
                             │ supabase.functions.invoke('create-order')
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Supabase Edge Functions (Deno)                    │
│                                                                     │
│  create-order/                     track-qr-scan/                   │
│  ├── Validate input                ├── Fire-and-forget               │
│  ├── Verify cafe exists            └── Insert qr_scan record        │
│  ├── Geo-fence (Haversine 200m)                                     │
│  ├── Rate limit (1 order/3min)     confirm-order/                   │
│  ├── Find/create customer          └── Called by admin dashboard    │
│  ├── Re-fetch menu prices (DB)                                      │
│  ├── Calculate total server-side                                    │
│  ├── INSERT order                                                   │
│  └── INSERT order_items (rollback on fail)                          │
└────────────────────────────────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                   Supabase (PostgreSQL + Realtime)                   │
│                                                                     │
│  cafes ── orders ── order_items ── menu_items ── vendors            │
│              │                                       │              │
│          customers                              qr_scan             │
│                                                                     │
│  Realtime: postgres_changes (INSERT on orders)                      │
│  ──────────────────────────────────────────────                     │
│            │                                                        │
│            ▼                                                        │
│  ┌──────────────────────────────────────────────────────────┐      │
│  │  Admin Dashboard (/admin)                                │      │
│  │  ├── Role: admin      → full view, RBAC management       │      │
│  │  ├── Role: food_vendor → scoped to own orders + toggle   │      │
│  │  └── Role: cafe_owner  → read-only (future)              │      │
│  └──────────────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────────────┘
```

### Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Framework** | Next.js 16 (App Router) | SSR, routing, Server Actions |
| **Language** | TypeScript 5 | Strict typing across the full stack |
| **Styling** | Tailwind CSS v4 | Mobile-first, `@import "tailwindcss"` syntax |
| **State** | Zustand 5 + `sessionStorage` | Cart persistence across page navigations |
| **Auth** | Supabase Auth | Email/password login, JWT, `app_metadata` RBAC |
| **Database** | Supabase PostgreSQL | RLS policies, relational schema |
| **Realtime** | Supabase Realtime (WebSockets) | Instant new-order push to admin dashboard |
| **Edge Functions** | Deno (Supabase) | `create-order`, `confirm-order`, `track-qr-scan` |
| **Middleware** | Next.js `middleware.ts` | Edge route guard — session validation + role-based redirects |
| **Server Actions** | Next.js `'use server'` | RBAC-protected mutations (vendors, menu, roles) |
| **Notifications** | Telegram Bot API | Per-vendor order push from `create-order` via `EdgeRuntime.waitUntil` |
| **Icons** | Lucide React | Consistent icon system |
| **QR Generation** | `qrcode` (npm) + Canvas API | Branded QR image with football logo overlay |

---

## 🔄 Core Workflows

### 1. Customer Ordering Flow

```
[Table QR Code]
      │
      ▼
/cafe/{slug}?table={n}
      │
      ├── track-qr-scan Edge Fn fires (fire-and-forget, .catch(() => {}))
      ├── Fetch cafe by slug (anon client)
      ├── Fetch menu_items WHERE status='ACTIVE' WITH vendors.is_open
      │
      ▼
[Menu Page] ─── Animated marquee support banner (CSS @keyframes)
      │         2-column grid, vendor-closed items disabled
      │
      ▼ (tap + button on MenuItemCard)
[Zustand CartStore] ─── addItem() / updateQuantity() — max 10/item
      │                  Persisted to sessionStorage ('wc26-cart')
      │
      ▼ (CartBar floats up from bottom)
/cafe/{slug}/checkout?table={n}
      │
      ├── Edit cart (±qty, trash on qty=1)
      ├── Fill: name (max 30), phone (VN regex 0[35789]XXXXXXXX), table, note
      │
      ▼ (GeoCheckButton)
      ├── navigator.geolocation.getCurrentPosition()
      ├── If cafe has lat/lng → passes coords to create-order
      │
      ▼ supabase.functions.invoke('create-order')
      │
[create-order Edge Function]
      ├── Server validation: all fields, phone regex, max qty=10
      ├── Verify cafe exists + fetch geo coords from DB
      ├── Haversine distance check (server-side, max 200m) if cafe has coords
      ├── Find-or-create customer by phone number
      ├── Rate limit: count orders by customer_id in last 180s → 429 if >0
      ├── Re-fetch menu_items prices from DB (zero-trust pricing)
      ├── Validate all items are ACTIVE
      ├── Calculate total_amount server-side
      ├── INSERT order (status: PENDING)
      ├── INSERT order_items (batch)
      └── Rollback: DELETE order if order_items insert fails
      │
      ▼
/cafe/{slug}/success?order={uuid}&table={n}
      ├── clearCart()
      └── [Gọi Thêm Món] → back to /cafe/{slug}?table={n}
```

### 2. Admin / Vendor Dashboard Flow

```
/login (Supabase Auth)
      │
      ▼
/admin
      │
      ├── supabase.auth.getUser() → reads user.app_metadata.role
      │
      ├── role = 'admin'
      │     ├── Sees ALL orders, grouped by vendor kitchen
      │     ├── Confirm any order → confirm-order Edge Fn
      │     ├── [Thêm Món] → createMenuItemAction() Server Action
      │     ├── [Phân quyền] → assignUserRole() Server Action
      │     └── [Tạo QR Cafe] → /admin/qr
      │
      ├── role = 'food_vendor'
      │     ├── Fetches orders filtered by vendor_id (own items only)
      │     ├── Toggle kitchen open/close → toggleVendorIsOpen() Server Action
      │     │     └── Verified server-side: referenceId must match vendorId
      │     └── Confirm orders belonging to own kitchen
      │
      └── Supabase Realtime subscription (postgres_changes INSERT on orders)
            ├── New order arrives → prepended to list
            ├── 8-second green highlight animation on new card
            ├── Stats.pending incremented optimistically
            └── HTML5 AudioContext.createBufferSource() → plays notification MP3
                  └── User must click Bell icon first (browser autoplay policy)
```

### 3. QR Code Creation Flow (Admin)

```
/admin/qr
      │
      ├── Fill: cafe name, slug (auto-generated from name via NFD normalize + kebab-case)
      ├── Location, revenue_share %, optional GPS (lat/lng or browser geolocation)
      ├── Slug uniqueness check (anon client query)
      ├── INSERT cafe → Supabase
      │
      ▼ (on success)
[QRGenerator Component]
      ├── qrcode.toCanvas() → generates raw QR onto temp <canvas>
      ├── Draws gradient background + rounded border (Canvas 2D API)
      ├── Overlays football emoji ⚽ in center circle
      ├── Adds branded footer text
      └── QR URL: window.location.origin + /cafe/{slug}
      │
[QRPreviewCard]
      └── Download PNG button → canvas.toDataURL('image/png') → <a download>
```

### 4. Matches Schedule Flow

```
/matches?cafe={slug}&table={n}
      │
      ├── Static seed data (seedMatches — ~90 WC 2026 fixtures)
      ├── Tab filter: UPCOMING | FINISHED
      ├── Manual refresh: 5-minute cooldown timer (formatCooldown countdown display)
      ├── Cart persists across navigation (sessionStorage)
      └── Floating mini-cart bar → back to /cafe/{slug}?table={n}
```

---

## 🗄️ Database Schema

```sql
cafes        id | name | slug | location | revenue_share | lat | lng | created_at
vendors      id | name | phone | address | is_open | created_at
customers    id | name | phone | created_at
menu_items   id | name | price | image_url | status | vendor_id | created_at
orders       id | cafe_id | customer_id | table_number | total_amount | status | note | created_at
order_items  id | order_id | menu_item_id | quantity | price
qr_scan      id | cafe_id | customer_id | created_at
user_roles   id | user_id | role | reference_id | created_at
```

> **Key design decision:** `menu_items` has a `vendor_id` but **no `cafe_id`** — the menu is global and shared across all partner cafés. This simplifies vendor onboarding and allows a single kitchen to serve multiple café locations without duplicating menu management.

---

## 🔐 Security Model

| Layer | Mechanism | Details |
|---|---|---|
| **Auth** | Supabase Auth JWT | Email/password, session managed by `@supabase/ssr` |
| **RBAC** | `app_metadata.role` | Set by admin via `auth.admin.updateUserById()` — tamper-proof by client |
| **Server Actions** | `'use server'` + role check | Every mutation verifies `user.app_metadata.role` before executing |
| **Edge Functions** | Service Role Key | Only in Deno env, never exposed to browser |
| **Pricing** | Zero-trust | `create-order` ignores all frontend prices, re-fetches from DB |
| **Geo-fence** | Haversine (server-side) | 200m radius check cannot be bypassed via client request manipulation |
| **Rate Limiting** | DB count query | 1 order per phone per 180 seconds, enforced in Edge Function |
| **Input Validation** | Dual-layer | Client-side UX validation + full server-side re-validation in Edge Fn |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- Supabase CLI
- A Supabase project

### Environment Variables

Create `wc26-food-fe/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
```

### Local Development

```bash
# Install dependencies
cd wc26-food-fe
npm install

# Start Next.js dev server
npm run dev

# Apply database migrations (schema, RLS, roles, geo, vendor flags)
npx supabase db push --project-ref <ref>

# Deploy Edge Functions
npx supabase functions deploy create-order --project-ref <ref>
npx supabase functions deploy confirm-order --project-ref <ref>
npx supabase functions deploy track-qr-scan --project-ref <ref>
```

> **Edge Function secrets** (`supabase/functions/.env`, git-ignored): set `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, and any per-vendor chat IDs used by `create-order`'s Telegram notifier.

---

## 🧭 My Journey: From Backend Engineer

This project was built intentionally as a **comfort-zone exit**. I'm a backend engineer by trade — comfortable with APIs, databases, and distributed systems. This was my deliberate step into the full stack. Here's what I learned:

### Shifting Mental Models: From REST to React State

The hardest paradigm shift wasn't the syntax — it was the *data flow*. On the backend, I think in terms of request → process → response. In React, I had to embrace a fundamentally different model: state as the single source of truth, with the UI as a pure function of that state.

The cart (`useCartStore` with Zustand) was where this clicked. Rather than managing cart state in a server session, I built a reactive in-memory + sessionStorage store that synchronizes the floating `CartBar`, the `MenuItemCard` quantities, and the `CheckoutPage` from a single Zustand slice. The `addItem` logic — checking for existing items, capping at `MAX_QTY = 10`, updating in-place — is pure domain logic that I could unit test independently of any UI framework.

### Designing the Database Schema for an O2O Platform

The schema decision I'm most proud of: **`menu_items` has no `cafe_id`**.

My first instinct as a backend engineer was to scope everything to the café — a natural multi-tenant design. But the business model here is a shared ghost-kitchen network: multiple satellite vendors serving all partner cafés. Coupling menu items to cafés would have required duplicating menu entries for every vendor–café pairing. The `vendor_id` foreign key instead creates a clean vendor-centric catalog, and the café is only relevant at the order level (for routing and revenue tracking). That single decision eliminated an entire class of data consistency bugs before they existed.

### Implementing RBAC with Supabase Auth `app_metadata`

Coming from backends where I'd implement RBAC with middleware and JWT claims, Supabase's `app_metadata` was the right primitive here. The key insight was **where to store the claim**: `user_metadata` is user-editable; `app_metadata` requires the service role to modify. By storing `role` and `reference_id` (the UUID of the vendor or café the user belongs to) in `app_metadata`, I get tamper-proof role claims that are embedded in every JWT, without needing a separate role-lookup DB call on each request.

The `toggleVendorIsOpen` Server Action illustrates the full security chain:
1. Read session from cookie via `createSupabaseServerClient()`
2. Verify `app_metadata.role === 'food_vendor'`
3. Verify `app_metadata.reference_id === vendorId` (the vendor can only toggle *their own* kitchen)
4. Only then execute the `UPDATE`

### Making Architectural Trade-offs for an MVP

**Realtime vs. Polling:** The admin dashboard uses Supabase Realtime (WebSockets) for new order push. This was a deliberate choice over polling — not because polling was technically inferior, but because the UX requirement was zero-latency notification. For a kitchen operator in a loud café, a 15-second polling delay means cold food. WebSockets were the right call, and Supabase's `postgres_changes` channel made it near-trivial to implement.

**Geo-fence as both UX and fraud protection:** The Haversine distance check serves two purposes. From a UX perspective, it prevents confused customers from ordering to the wrong café. From a business perspective, it prevents fraudulent orders placed remotely. Running it *server-side* in the Edge Function — not just client-side — was non-negotiable. A client-side check is a UI affordance. A server-side check is a contract.

**Rate limiting without Redis:** For an MVP, a full Redis-backed rate limiter would be over-engineering. Instead, a single `SELECT COUNT(*) FROM orders WHERE customer_id = $1 AND created_at > now() - interval '3 minutes'` gives me exactly what I need at Postgres speeds. The trade-off is that it doesn't scale to millions of concurrent users — but for a city-scale MVP during a World Cup, it's entirely sufficient.

**Cart in `sessionStorage`, not `localStorage`:** A deliberate UX decision. `localStorage` would persist the cart across browser sessions and tabs, leading to stale orders and confusion (ordering items from a café you scanned two days ago). `sessionStorage` scopes the cart to the current tab, which maps precisely to the user's intent — each QR scan is a fresh ordering session.

### UX Details: The Things That Make It Feel Real

- **The CSS marquee banner:** An infinite scrolling support hotline on the menu page, built with `@keyframes` and `animate-marquee`. No JavaScript. No library. Just a repeating array of `<span>` elements and a CSS animation that loops. It draws the eye without interrupting the ordering flow.
- **The HTML5 Audio API for notifications:** Browser autoplay policies mean you can't play sounds without a user gesture. The solution: a `Bell` toggle button that the operator presses once to "unlock" audio. On first click, an `AudioContext` is created, the MP3 is fetched as `ArrayBuffer`, decoded with `ctx.decodeAudioData()`, and stored in a ref. Subsequent orders trigger `createBufferSource().start()` — with no re-fetch, no re-decode, and no race conditions. The ref pattern (`soundEnabledRef` mirroring the `soundEnabled` state) ensures the Realtime callback closure always reads the *current* sound preference, not the stale one captured at subscription time.
- **Optimistic UI on order confirmation:** When a vendor confirms an order, the status updates in the local `orders` state array immediately, and the stats cards (`pending - 1`, `confirmed + 1`, `revenue + amount`) update in the same render. The server call happens in parallel. If it fails, the state can be rolled back. The result is an interface that feels instant even on slow connections.

---

## 📁 Project Structure

```
wc26-food-fe/
├── middleware.ts                   # Edge route guard: session + role-based redirects
├── next.config.ts                  # Remote image patterns (Supabase storage)
├── app/
│   ├── layout.tsx                  # Root layout: Geist font, no-zoom viewport, error recovery
│   ├── page.tsx                    # Landing page
│   ├── error.tsx / global-error.tsx# Error boundaries
│   ├── login/page.tsx              # Supabase Auth login
│   ├── cafe/[slug]/
│   │   ├── page.tsx                # Customer menu (anon RLS + qr-scan tracking)
│   │   ├── checkout/page.tsx       # Cart + order form + geo-check
│   │   └── success/page.tsx        # Order confirmation
│   ├── matches/page.tsx            # WC 2026 fixture list (+ floating cart)
│   ├── admin/
│   │   ├── page.tsx                # Order dashboard (Realtime + RBAC scoping)
│   │   ├── actions.ts              # Server Actions (RBAC-protected mutations)
│   │   └── qr/page.tsx             # Café + QR code creation
│   ├── cafe-dashboard/page.tsx     # Café owner analytics
│   └── test/page.tsx               # Dev connectivity probe
├── src/
│   ├── components/
│   │   ├── CartBar.tsx             # Floating cart CTA
│   │   ├── MenuItemCard.tsx        # Product card with +/- controls
│   │   ├── GeoCheckButton.tsx      # Geolocation-aware submit button
│   │   ├── admin/                  # FormInput, SubmitButton, MenuItemForm,
│   │   │                           #   QRGenerator, QRPreviewCard,
│   │   │                           #   UserRoleModal, VendorFormModal
│   │   └── matches/                # MatchCard, StatusBadge, TabSwitcher
│   ├── lib/
│   │   ├── supabaseClient.ts       # Browser client (@supabase/ssr)
│   │   ├── supabaseServer.ts       # Server client (cookies)
│   │   ├── supabaseAdmin.ts        # Service role client
│   │   ├── getDistance.ts          # Haversine distance helper
│   │   └── isOrderingOpen.ts       # Time-window check (22:00–12:00 VN)
│   ├── data/matches.ts             # WC 2026 seed fixtures + Team/Match types
│   ├── store/cartStore.ts          # Zustand + sessionStorage persistence
│   ├── audio/                      # Notification sound asset
│   └── types/index.ts              # Shared TypeScript interfaces
└── supabase/
    ├── config.toml                 # verify_jwt = false for all functions
    ├── migrations/                 # RLS, timezone, geo, auth roles, vendor flags...
    └── functions/
        ├── create-order/           # Main ordering logic + Telegram notify (Deno)
        ├── confirm-order/          # Admin/vendor order confirmation (Deno)
        └── track-qr-scan/          # Analytics fire-and-forget (Deno)
```

---

<div align="center">

Built with ⚽ and a lot of late-night caffeine.
</div>
