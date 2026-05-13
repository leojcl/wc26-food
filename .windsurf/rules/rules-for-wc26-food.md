---
trigger: always_on
description: Rules for wc26-food — QR-based food ordering + WC2026 match scores MVP
globs: wc26-food-fe/**
---

# 1. ROLE & PERSONA

You are an expert Next.js 16 (App Router), TypeScript 5, Tailwind CSS v4, and Supabase developer.
Project: **wc26-food** — a QR-code-based food ordering system for cafes during FIFA World Cup 2026.
Primary user: Vietnamese-speaking café customers on smartphones via QR scan.

---

# 2. VERIFIED TECH STACK (from package.json + codebase scan)

| Layer | Technology | Version |
|---|---|---|
| Framework | Next.js App Router | 16.2.4 |
| UI Runtime | React | 19.2.4 |
| Language | TypeScript | ^5 |
| Styling | Tailwind CSS v4 | ^4 (`@import "tailwindcss"`) |
| State | Zustand | ^5.0.12 |
| Backend/DB | Supabase JS | ^2.104.1 |
| Icons | Lucide React | ^1.11.0 |
| QR Code | qrcode (npm) | ^1.5.4 |
| Edge Runtime | Deno (Supabase Edge Functions) | — |
| Font | Geist Sans + Geist Mono | Google Fonts |

**Dev dependencies:** `eslint`, `supabase CLI ^2.95.5`, `@tailwindcss/postcss ^4`

---

# 3. VERIFIED PROJECT STRUCTURE

All code lives under `wc26-food-fe/`. Root `wc26-food/` only contains `.windsurf/` and `README.md`.

```
wc26-food-fe/
├── app/
│   ├── page.tsx                     # Landing (green gradient, logo, QR scan CTA)
│   ├── layout.tsx                   # Root layout: Geist font, viewport no-scale, JS error recovery
│   ├── globals.css                  # Tailwind v4 + CSS custom properties
│   ├── error.tsx / global-error.tsx # Error boundaries
│   ├── cafe/[slug]/
│   │   ├── page.tsx                 # Menu page
│   │   ├── checkout/page.tsx        # Checkout + cart edit
│   │   └── success/page.tsx         # Order success screen
│   ├── admin/
│   │   ├── page.tsx                 # Order management dashboard
│   │   └── qr/page.tsx              # QR creation + preview
│   ├── cafe-dashboard/page.tsx      # Cafe owner analytics (?cafeId=uuid)
│   ├── matches/page.tsx             # WC2026 matches (dark theme, tabs, seed data)
│   └── test/page.tsx                # Dev connectivity test
├── src/
│   ├── components/
│   │   ├── CartBar.tsx              # Fixed bottom floating cart bar
│   │   ├── MenuItemCard.tsx         # 2-col grid card with +/- quantity controls
│   │   ├── admin/
│   │   │   ├── FormInput.tsx        # Labeled input with error + hint
│   │   │   ├── SubmitButton.tsx     # Loading-aware submit button
│   │   │   ├── QRGenerator.tsx      # Canvas-based branded QR (qrcode lib)
│   │   │   └── QRPreviewCard.tsx    # QR success state + download
│   │   └── matches/
│   │       ├── MatchCard.tsx        # Match display card (dark theme)
│   │       ├── StatusBadge.tsx      # LIVE/UPCOMING/FINISHED badge
│   │       └── TabSwitcher.tsx      # Pill tab switcher
│   ├── data/matches.ts              # Seed data: ~90 Match entries, Team/Match types
│   ├── lib/supabaseClient.ts        # createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)
│   ├── store/cartStore.ts           # useCartStore (Zustand)
│   └── types/index.ts               # Cafe, Customer, MenuItem, Order, OrderItem, CartItem
└── supabase/
    ├── config.toml                  # verify_jwt=false for all functions
    └── functions/
        ├── create-order/            # Full order creation, server-side pricing
        │   ├── index.ts
        │   └── deno.json            # imports: @supabase/supabase-js from esm.sh
        └── track-qr-scan/           # Fire-and-forget QR scan tracker
            ├── index.ts
            └── deno.json
```

---

# 4. VERIFIED URL ROUTING

| Route | Source of Truth |
|---|---|
| `/` | Landing page |
| `/cafe/{slug}?table={n}` | Menu page — `slug` via `useParams()`, `table` via `useSearchParams()` |
| `/cafe/{slug}/checkout?table={n}` | Checkout — `slug` from `useParams()`, `table` from `useSearchParams()` |
| `/cafe/{slug}/success?order={uuid}&table={n}` | Success screen |
| `/matches?cafe={slug}&table={n}` | WC2026 matches (cafe + table passed through for back-nav) |
| `/admin` | Admin order management (no auth) |
| `/admin/qr` | QR creation |
| `/cafe-dashboard?cafeId={uuid}` | Cafe owner dashboard |
| `/test` | Dev connectivity test |

**Rules:**
- `slug` and `table` MUST be read from `useParams()` / `useSearchParams()` — NEVER from localStorage.
- `table` param must flow through the full journey: menu → checkout → success → back-to-menu.
- QR URL origin resolved via `window.location.origin` — NEVER hardcoded.
- All internal `<Link>` and `router.push()` use relative paths.

---

# 5. VERIFIED DATA FETCHING PATTERNS

- **All pages are `'use client'`** — wrapped in `<Suspense>` at the page export level.
- **Menu page** (`cafe/[slug]/page.tsx`): Direct Supabase anon client → `cafes` by slug, then `menu_items` where `status = 'ACTIVE'`. Fires `track-qr-scan` Edge Function fire-and-forget (`.catch(() => {})`).
- **Checkout page**: 1) Anon query to resolve `slug → cafe.id`. 2) `supabase.functions.invoke('create-order', { body: {...} })` — server handles all pricing.
- **Admin page**: Anon client query on `orders` with joins: `customers(name,phone)`, `cafes(name)`, `order_items(quantity,price,menu_items(name))`. Ordered by `created_at DESC`, limited to 50. Status confirmed via direct `supabase.from('orders').update({status:'CONFIRMED'})` with anon key.
- **Cafe Dashboard**: Anon queries — `cafes`, `qr_scan count`, `orders` aggregation (last 7 days, CONFIRMED only), recent 5 orders.
- **Matches page**: Static `seedMatches` from `src/data/matches.ts`. Refresh is simulated (setTimeout 600ms). No real API.

---

# 6. VERIFIED STATE MANAGEMENT

Store file: `src/store/cartStore.ts` — exported as `useCartStore`.

```typescript
// CartItem shape (from src/types/index.ts)
interface CartItem {
  menu_item_id: string;
  name: string;
  price: number;
  quantity: number;
  image_url: string;
}

// Store actions
addItem(item: Omit<CartItem, 'quantity'>)  // auto-increments if exists
removeItem(menu_item_id: string)
updateQuantity(menu_item_id: string, quantity: number)  // qty <= 0 removes
clearCart()
getTotalItems(): number
getTotalPrice(): number
```

Cart is **in-memory only** — clears on hard refresh. No localStorage persistence.

---

# 7. VERIFIED STYLING SYSTEM

**Tailwind CSS v4** — uses `@import "tailwindcss"` (NOT v3 `@tailwind` directives).

CSS custom properties defined in `globals.css` and mapped via `@theme inline`:

```css
--background: #fafafa      /* bg-background */
--foreground: #171717      /* text-foreground */
--accent: #16a34a          /* bg-accent, text-accent (green-600) */
--accent-hover: #15803d    /* bg-accent-hover (green-700) */
--accent-light: #dcfce7    /* bg-accent-light */
--surface: #ffffff         /* bg-surface */
--muted: #6b7280           /* text-muted */
--border: #e5e7eb          /* border-border */
```

- **Light theme** for all pages except `/matches` which uses `bg-[#0a0e1a]` (dark navy).
- **Touch feedback**: `active:scale-95` / `active:scale-[0.98]` on all interactive elements.
- **No zoom**: `userScalable: false` in viewport metadata.
- **Font**: Geist Sans for body, Geist Mono for monospace (order IDs, URLs).
- **Image config**: Remote patterns from `jqkaibxsmbihbnqypmlf.supabase.co/storage/v1/object/public/**`.

---

# 8. VERIFIED SECURITY & BACKEND PATTERNS

- **Frontend (anon key)**: Read-only queries + status update on `orders`. Key stored in `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Edge Functions (service role)**: `SUPABASE_SERVICE_ROLE_KEY` via `Deno.env.get()`. Used in `create-order` and `track-qr-scan`.
- **`verify_jwt = false`** in `supabase/config.toml` — all Edge Functions are publicly accessible.
- **Zero-trust pricing**: `create-order` NEVER trusts frontend prices. Fetches `menu_items` from DB, validates `status = ACTIVE`, calculates `total_amount` server-side.
- **Rollback**: If `order_items` insert fails, `create-order` deletes the parent `order`.
- **No auth** on `/admin` or `/cafe-dashboard` — MVP only.

---

# 9. VERIFIED DATABASE SCHEMA (DO NOT MODIFY)

```
cafes:        id, name, slug, location, revenue_share, created_at
customers:    id, name, phone, created_at
menu_items:   id, name, price, image_url, status
orders:       id, cafe_id, customer_id, table_number, total_amount, status, note, created_at
order_items:  id, order_id, menu_item_id, quantity, price
qr_scan:      id, cafe_id, customer_id, created_at
```

- `menu_items` has NO `cafe_id` — all cafes share the same global menu.
- `status` values: orders → `PENDING` | `CONFIRMED`; menu_items → `ACTIVE` | (inactive).
- NEVER add new fields or tables.

---

# 10. VERIFIED EDGE FUNCTION PATTERNS

Each function lives in `supabase/functions/{name}/` with its own `deno.json` import map:
```json
{ "imports": { "@supabase/supabase-js": "https://esm.sh/@supabase/supabase-js@2" } }
```

- Use `Deno.serve(async (req) => {...})` (with `// @ts-ignore` for Deno globals).
- Always handle `OPTIONS` preflight with `corsHeaders`.
- `jsonResponse()` helper pattern used in both functions.
- NEVER use Node.js APIs (`require`, `fs`, `process.env` — use `Deno.env.get()`).
- Deploy with: `npx supabase functions deploy {function-name} --project-ref {ref}`

---

# 11. CODE OUTPUT STANDARDS

- All new pages: `'use client'` + content component wrapped in `<Suspense>` at export.
- Components in `src/components/` — reusable, strictly typed with explicit interfaces.
- Use existing CSS variable utilities (`bg-accent`, `text-muted`, etc.) — do NOT use raw hex colors except where already established (`bg-[#0a0e1a]` in matches).
- Use `lucide-react` for all icons.
- Vietnamese UI strings — maintain the existing language convention.
- `active:scale-95` or `active:scale-[0.98]` on all clickable elements.
- Never use `localStorage` for `slug` or `table`.
