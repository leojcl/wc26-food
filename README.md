<div align="center">

# ⚽ WC26 Food

**QR-code food ordering for cafés showing late-night World Cup 2026 matches in Vietnam.**

Scan. Order. Eat. Never miss a goal.

[![CI](https://github.com/leojcl/wc26-food/actions/workflows/ci.yml/badge.svg)](https://github.com/leojcl/wc26-food/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Realtime-3ECF8E?logo=supabase&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)

<img src="docs/images/menu.png" width="240" alt="Café menu with two dishes in the cart">
<img src="docs/images/checkout.png" width="240" alt="Checkout form with name, phone, table and note">
<img src="docs/images/success.png" width="240" alt="Order confirmation screen">

</div>

## The problem

World Cup 2026 matches kick off in the middle of the night in Vietnam. Cafés are full,
their kitchens are closed or overwhelmed, and delivery apps are slow at 2 AM.

WC26 Food connects those cafés to nearby partner kitchens. A customer scans the QR code
in the café, orders from a shared menu without installing an app or creating an account,
and the kitchen delivers to the table.

## Features

**Customers**
- Open a café's menu from its QR code and check out with a name, phone, and table number
- Browse the match schedule without losing the cart

**Kitchens** (`food_vendor`)
- Get new orders live, with a sound alert and an optional Telegram message
- Confirm orders and open or close the kitchen

**Café owners** (`cafe_owner`)
- See seven-day QR scans, confirmed orders, revenue, and conversion rate

**Admins** (`admin`)
- Manage all orders, add cafés, kitchens, and dishes, assign roles, and generate branded QR codes

The interface is in Vietnamese.

## Architecture

```mermaid
flowchart LR
  C[Customer browser] -->|read menu, anon key| DB[(Postgres + RLS)]
  C -->|place order| CO[create-order]
  C -->|scan event| QR[track-qr-scan]
  S[Staff browser] -->|read orders, user JWT| DB
  S -->|confirm| CF[confirm-order]
  S -->|manage| SA[Next.js Server Actions]
  CO --> DB
  QR --> DB
  CF --> DB
  SA --> DB
  DB -->|Realtime: new order| S
  CO -.->|optional| T[Telegram]
```

| Layer | Technology |
|---|---|
| Web app | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Cart | Zustand, persisted to `sessionStorage` |
| Backend | Supabase: Postgres, Auth, Realtime, Edge Functions (Deno) |

### Data model

| Table | Purpose |
|---|---|
| `cafes` | Partner cafés, with optional GPS coordinates |
| `vendors` | Partner kitchens and whether they are open |
| `menu_items` | Dishes, each owned by a kitchen |
| `customers` | Name and phone, unique by phone |
| `orders`, `order_items` | Orders, with the price at the time of purchase |
| `qr_scan` | Scan events for conversion analytics |
| `user_roles` | Staff role, plus the café or kitchen it applies to |

`menu_items` deliberately has no `cafe_id`. Every kitchen serves every café, so one shared
menu avoids duplicating each dish per café.

## Security model

| Concern | Approach |
|---|---|
| Data access | Row Level Security on every table. Staff see only their own café's or kitchen's orders and customers. |
| Business data | Column grants hide kitchen phone numbers, addresses, and revenue share from the public API. |
| Roles | Stored in `app_metadata`, which users cannot edit, and synced from `user_roles` by a trigger. |
| Prices | `create-order` ignores client prices and calculates the total from the database. |
| Writes | Customers cannot write to tables. Orders go through Edge Functions that validate input again. |
| Order spam | One order per phone every 3 minutes, and one pending order per phone per café. |
| Remote orders | Cafés with coordinates accept orders only from a reported location within 200 m. |
| Browser | Security headers block framing and MIME sniffing, and limit device permissions. |

Edge Functions run with `verify_jwt = false`. `create-order` and `track-qr-scan` are public
by design, and `confirm-order` verifies the caller's token and role itself.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

### Known limitations

- **Location can be faked.** The browser reports it, so the geofence deters remote orders but does not prove presence.
- **Phone numbers are not verified.** Someone can avoid the rate limit by changing numbers. There is no OTP, CAPTCHA, or IP limit.
- **Simultaneous requests can pass the rate limit.** It checks and then inserts, without a lock.
- **One confirmation covers the whole order.** If an order includes dishes from two kitchens, either one confirms it for both.
- **The match schedule is static.** It does not show live scores.
- **There are no automated tests.** CI runs lint, type checks, a build, and a dependency audit.

## Getting started

You need Node.js 22+ and a [Supabase](https://supabase.com) project.

**1. Install**

```bash
git clone https://github.com/leojcl/wc26-food.git
cd wc26-food/wc26-food-fe
npm install
cp .env.example .env.local   # then fill in your project's values
```

**2. Set up the backend**

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
npx supabase functions deploy
```

Then enable Realtime for new-order alerts, in the Supabase SQL editor:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
```

**3. Create the first admin**

Add a user under **Authentication → Users** in Supabase, then run:

```sql
INSERT INTO user_roles (user_id, role) VALUES ('<user-id>', 'admin');
```

**4. Run**

```bash
npm run dev
```

Sign in at http://localhost:3000/login. Add a kitchen and a café from `/admin/qr` and a dish
from `/admin`, then open `/cafe/<slug>?table=1` as a customer.

> Ordering is open from 22:00 to 06:00 Vietnam time. To test outside those hours, change the
> check in both `src/lib/isOrderingOpen.ts` and `supabase/functions/create-order/index.ts`.

### Environment variables

| Variable | Where | Required | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Web | Yes | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Web | Yes | Public by design, protected by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Web, server only | Yes | **Secret.** Bypasses RLS |
| `NEXT_PUBLIC_SUPPORT_PHONE` | Web | No | Shows a hotline banner on the menu |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Edge Functions | No | Order alerts. These send the customer's name and phone to Telegram |
| `ALLOWED_ORIGIN` | Edge Functions | No | CORS origin for `confirm-order` |

Set Edge Function values with `npx supabase secrets set NAME=value`.

## Project structure

```
wc26-food-fe/
├── app/                  Pages: café menu, checkout, admin, café dashboard, matches
├── src/                  Components, cart store, Supabase clients, match data
├── middleware.ts         Role-based route guard
└── supabase/
    ├── migrations/       Schema, RLS policies, grants
    └── functions/        create-order, confirm-order, track-qr-scan
```

## What I learned

I'm a backend engineer, and I built this to get out of my comfort zone and ship a full product.

- **State instead of request and response.** The cart is one Zustand store that drives the
  menu, the floating cart bar, and checkout. It uses `sessionStorage` so that a cart from one
  café doesn't reappear days later in another.
- **Authorization belongs in the database.** Route guards improve the experience, but the
  browser talks to Postgres directly, so RLS is the real boundary. It filters rows and not
  columns, which is why column grants matter too.
- **Realtime was worth it.** In a loud kitchen, an order that appears on the next refresh is
  an order that gets missed.
- **Browsers block sound until a user interacts.** Staff turn on alerts once, and the decoded
  audio is then reused for every new order.

## Disclaimer

This is an independent project. It is not affiliated with, endorsed by, or sponsored by FIFA.
"FIFA" and "World Cup" are trademarks of their respective owners.
