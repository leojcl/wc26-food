@AGENTS.md
# wc26-food — CLAUDE.md
*Last updated: deep scan May 2026. This file reflects the VERIFIED state of the codebase.*

You are an expert Next.js 16 (App Router), TypeScript 5, Tailwind CSS v4, and Supabase developer.
Project: QR-code-based food ordering for Vietnamese cafes during FIFA World Cup 2026.

---

## VERIFIED TECH STACK

| Layer | Technology | Version |
|---|---|---|
| Framework | Next.js App Router | 16.2.4 |
| UI Runtime | React | 19.2.4 |
| Language | TypeScript | ^5 |
| Styling | Tailwind CSS v4 | ^4 (`@import "tailwindcss"`, NOT v3 directives) |
| State | Zustand | ^5.0.12 |
| Backend/DB | Supabase JS | ^2.104.1 |
| Icons | Lucide React | ^1.11.0 |
| QR Code | qrcode (npm, canvas-based) | ^1.5.4 |
| Edge Runtime | Deno (Supabase Edge Functions) | — |
| Font | Geist Sans + Geist Mono (Google Fonts) | — |

---

## VERIFIED PROJECT STRUCTURE

```
wc26-food-fe/
├── app/
│   ├── page.tsx                     # Landing (green gradient, logo)
│   ├── layout.tsx                   # Geist font, viewport userScalable:false, JS error recovery
│   ├── globals.css                  # Tailwind v4 + CSS custom properties
│   ├── error.tsx / global-error.tsx
│   ├── cafe/[slug]/
│   │   ├── page.tsx                 # Menu page (useParams + useSearchParams)
│   │   ├── checkout/page.tsx        # Checkout form + editable cart
│   │   └── success/page.tsx         # Order success screen
│   ├── admin/
│   │   ├── page.tsx                 # Order management (last 50, confirm button)
│   │   └── qr/page.tsx              # QR creation form + branded preview
│   ├── cafe-dashboard/page.tsx      # Cafe owner analytics (?cafeId=uuid)
│   ├── matches/page.tsx             # WC2026 matches dark-theme page
│   └── test/page.tsx                # Dev connectivity test
├── src/
│   ├── components/
│   │   ├── CartBar.tsx              # Fixed bottom floating cart (shows when cart non-empty)
│   │   ├── MenuItemCard.tsx         # 2-col grid card with +/- controls
│   │   ├── admin/
│   │   │   ├── FormInput.tsx        # Labeled input w/ error + hint
│   │   │   ├── SubmitButton.tsx     # Loading-aware submit
│   │   │   ├── QRGenerator.tsx      # Canvas QR with green border + ⚽ overlay
│   │   │   └── QRPreviewCard.tsx    # QR success state + PNG download
│   │   └── matches/
│   │       ├── MatchCard.tsx        # Dark-theme match card (flags, score, status)
│   │       ├── StatusBadge.tsx      # LIVE (red pulse) / UPCOMING (teal) / FT (gray)
│   │       └── TabSwitcher.tsx      # Pill tab switcher (teal active state)
│   ├── data/matches.ts              # ~90 seed matches, Match + Team types exported
│   ├── lib/supabaseClient.ts        # createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY)
│   ├── store/cartStore.ts           # useCartStore (Zustand) — in-memory only
│   └── types/index.ts               # Cafe, Customer, MenuItem, Order, OrderItem, CartItem
└── supabase/
    ├── config.toml                  # verify_jwt=false for both functions
    └── functions/
        ├── create-order/index.ts    # Full order pipeline, server-side pricing, rollback
        └── track-qr-scan/index.ts   # Fire-and-forget QR scan insert
```

---

## VERIFIED URL ROUTING

| URL | Page | Params |
|---|---|---|
| `/` | Landing | — |
| `/cafe/{slug}?table={n}` | Menu | `slug` → `useParams()`, `table` → `useSearchParams()` |
| `/cafe/{slug}/checkout?table={n}` | Checkout | same |
| `/cafe/{slug}/success?order={uuid}&table={n}` | Success | |
| `/matches?cafe={slug}&table={n}` | WC2026 Matches | `cafe` + `table` for back-nav |
| `/admin` | Order Management | — |
| `/admin/qr` | QR Creation | — |
| `/cafe-dashboard?cafeId={uuid}` | Cafe Dashboard | |
| `/test` | Dev test | — |

**Non-negotiable URL rules:**
- `slug` and `table` read ONLY from `useParams()` / `useSearchParams()` — NEVER localStorage.
- `table` param flows: menu → checkout → success → back-to-menu.
- QR origin resolved via `window.location.origin` only.
- All navigation uses relative paths.

---

## VERIFIED DATA FETCHING

- **All pages**: `'use client'` + inner content component + `<Suspense>` at the export level.
- **Menu page**: Anon client → `cafes` by `slug`, then `menu_items` where `status='ACTIVE'`. Fires `track-qr-scan` fire-and-forget (`.catch(() => {})`).
- **Checkout**: Anon query `slug→cafe.id`, then `supabase.functions.invoke('create-order', {body:{...}})`.
- **Admin**: Anon client, `orders` joined with `customers`, `cafes`, `order_items→menu_items`. `.limit(50)`. Direct `.update({status:'CONFIRMED'})` via anon key.
- **Cafe Dashboard**: Anon client — `cafes`, `qr_scan count`, `orders` aggregation (last 7 days, CONFIRMED), recent 5 orders.
- **Matches**: Static `seedMatches` array — no API. Refresh simulated (setTimeout 600ms).

---

## VERIFIED STATE MANAGEMENT

Store: `src/store/cartStore.ts` → exported as `useCartStore`.

```typescript
// CartItem (src/types/index.ts)
{ menu_item_id, name, price, quantity, image_url }

// Actions
addItem(Omit<CartItem,'quantity'>)  // increments qty if item exists
removeItem(menu_item_id)
updateQuantity(menu_item_id, qty)   // qty <= 0 removes item
clearCart()
getTotalItems(): number
getTotalPrice(): number
```

Cart is **in-memory only** — no localStorage, clears on hard refresh.

---

## VERIFIED STYLING SYSTEM

Tailwind CSS v4 with `@import "tailwindcss"` in `globals.css`. CSS vars → `@theme inline`:

```
bg-background  = #fafafa   |  text-foreground = #171717
bg-accent      = #16a34a   |  bg-accent-hover = #15803d
bg-accent-light= #dcfce7   |  bg-surface      = #ffffff
text-muted     = #6b7280   |  border-border   = #e5e7eb
```

- Light theme everywhere **except** `/matches` → `bg-[#0a0e1a]` dark navy hardcoded.
- Touch feedback on ALL interactive elements: `active:scale-95` or `active:scale-[0.98]`.
- `userScalable: false` in viewport.
- Font: Geist Sans (body), Geist Mono (order IDs, URLs, mono).
- Images served from: `jqkaibxsmbihbnqypmlf.supabase.co/storage/v1/object/public/**`.

---

## VERIFIED SECURITY PATTERNS

- **Frontend**: anon key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) — reads + order status update only.
- **Edge Functions**: `SUPABASE_SERVICE_ROLE_KEY` via `Deno.env.get()`.
- **`verify_jwt = false`** in `config.toml` — public access, no JWT.
- **Zero-trust pricing**: `create-order` fetches `menu_items` from DB, validates `status=ACTIVE`, calculates total server-side. Never trusts frontend price.
- **Rollback**: `create-order` deletes `order` if `order_items` batch insert fails.
- **No auth** on `/admin` or `/cafe-dashboard` — MVP constraint.

---

## VERIFIED DATABASE SCHEMA (FROZEN — DO NOT MODIFY)

```
cafes:        id, name, slug, location, revenue_share, created_at
customers:    id, name, phone, created_at
menu_items:   id, name, price, image_url, status          ← NO cafe_id (global menu)
orders:       id, cafe_id, customer_id, table_number, total_amount, status, note, created_at
order_items:  id, order_id, menu_item_id, quantity, price
qr_scan:      id, cafe_id, customer_id, created_at
```

- `menu_items` is a **global shared menu** — all cafes display the same items.
- Order `status`: `PENDING` | `CONFIRMED`
- Menu item `status`: `ACTIVE` | (other = hidden)
- **NEVER** add new fields or tables.

---

## VERIFIED EDGE FUNCTION PATTERNS

`deno.json` per function:
```json
{ "imports": { "@supabase/supabase-js": "https://esm.sh/@supabase/supabase-js@2" },
  "compilerOptions": { "lib": ["deno.window"], "strict": true } }
```

Code pattern:
```typescript
// @ts-ignore
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  // ... use Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
})
```

Deploy: `npx supabase functions deploy {name} --project-ref {ref}`

---

## KNOWN GAPS & IMPROVEMENTS NEEDED

1. **Global menu (no per-cafe filtering)** — `menu_items` has no `cafe_id`. All cafes show the same menu. This is a schema constraint; workaround would require a junction table.
2. **No admin authentication** — `/admin` and `/cafe-dashboard` are publicly accessible. Add Supabase Auth or a simple password gate before production.
3. **Matches data is static seed** — `src/data/matches.ts` has ~90 hardcoded matches. Needs a real API or a Supabase table + Edge Function for live scores.
4. **Admin status update bypasses server** — Order confirmation uses anon key directly. Should be an Edge Function to enforce server-side validation.
5. **No real-time order updates** — Admin must manually refresh. Supabase Realtime subscriptions would improve operator UX.
6. **Cart lost on hard refresh** — No `localStorage` or `sessionStorage` persistence. Add Zustand persist middleware if needed.
7. **Admin has no pagination** — Hard-coded `.limit(50)`. Will break at scale.
8. **`next.config.ts` has hardcoded ngrok subdomain** — Should be moved to `.env.local`.
9. **No test suite** — Zero unit or integration tests exist.
10. **Venue display commented out in MatchCard** — `MapPin` / venue data is commented out (lines 101-104 in `MatchCard.tsx`).

---

## CODE OUTPUT STANDARDS

- New pages: `'use client'` + Suspense wrapper at export (see existing pages for pattern).
- Components: `src/components/` with explicit TypeScript interfaces.
- CSS: use variable utilities (`bg-accent`, `text-muted`, etc.) — no raw hex except `bg-[#0a0e1a]` in matches.
- Icons: `lucide-react` only.
- UI strings: Vietnamese.
- All buttons: `active:scale-95` or `active:scale-[0.98]`.
- `slug` / `table`: read from URL only, never store.