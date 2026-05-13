---
description: Standard Operating Procedures for wc26-food — end-user ordering flow, admin operations, and developer feature workflow.
---

# WORKFLOW 1: End-User Ordering Flow (How Customers Use The System)

## Step 1: Scan QR Code
- Customer scans a physical QR code at their café table.
- QR encodes: `https://{origin}/cafe/{slug}?table={tableNumber}`
- `track-qr-scan` Edge Function is called fire-and-forget on page load (non-blocking).

## Step 2: Browse Menu (`/cafe/{slug}?table={table}`)
- Page fetches café info from `cafes` by `slug`, then `menu_items` where `status = 'ACTIVE'`.
- Items in 2-column grid via `MenuItemCard`. Tap `+` to add, `−` to reduce.
- Cart lives in Zustand `useCartStore` (in-memory, cleared on hard refresh).
- `CartBar` appears fixed at bottom when cart has items. Tap it to go to checkout.
- "Lịch Thi Đấu" header button → `/matches?cafe={slug}&table={table}` (cart persists).

## Step 3: Checkout (`/cafe/{slug}/checkout?table={table}`)
- Edit cart quantities, fill in: **Tên** (name), **Số điện thoại** (phone), **Số bàn** (pre-filled), **Ghi chú** (optional).
- Submit → resolves `slug → cafe.id` via anon query → calls `create-order` Edge Function.
- Server validates items, recalculates total, inserts `orders` + `order_items` (with rollback on failure).

## Step 4: Success Screen (`/cafe/{slug}/success?order={orderId}&table={table}`)
- Shows success animation, truncated order ID `#{orderId.slice(0,8).toUpperCase()}`.
- Cart is cleared. "Gọi Thêm Món" → back to menu with `table` param preserved.

---

# WORKFLOW 2: Admin Operations

## Confirming Orders (`/admin`)
1. Open `/admin` in browser (no login required — MVP).
2. View last 50 orders across all cafes, sorted newest first.
3. Summary cards: revenue (CONFIRMED only), pending count, confirmed count.
4. Tap "Xác nhận đơn" on PENDING orders → updates `status = 'CONFIRMED'` via anon client.
5. Tap "Làm mới" to manually refresh. No real-time.

## Creating a Café QR Code (`/admin/qr`)
1. Navigate from `/admin` → "Tạo QR Cafe".
2. Fill: **Tên quán**, **Slug** (auto-generated from name on blur, Vietnamese-safe), **Địa chỉ**, **Revenue share %**.
3. Slug uniqueness checked against Supabase before insert.
4. On submit: inserts into `cafes`, shows branded QR preview (green border, ⚽ overlay).
5. "Tải QR" → downloads as PNG for printing.

## Café Owner Dashboard (`/cafe-dashboard?cafeId={uuid}`)
1. Access with `?cafeId=` (get UUID from Supabase `cafes` table).
2. Last 7 days: QR scan count, confirmed orders, total revenue, conversion rate.
3. Recent 5 confirmed orders listed below.

---

# WORKFLOW 3: Adding a New Feature (Developer SOP)

## Step 1: Create the Page File
Route → file mapping (all under `wc26-food-fe/app/`):
- `/admin/reports` → `app/admin/reports/page.tsx`
- `/cafe/[slug]/newpage` → `app/cafe/[slug]/newpage/page.tsx`

Use the mandatory pattern:
```typescript
'use client';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';

function MyContent() {
  // useEffect + supabase anon client for data fetching
  return <div className="min-h-dvh bg-background">...</div>;
}

export default function MyPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-dvh"><Loader2 className="w-8 h-8 animate-spin text-accent" /></div>}>
      <MyContent />
    </Suspense>
  );
}
```

## Step 2: Add Types (if needed)
- Add new interfaces to `src/types/index.ts`.
- NEVER add new DB fields or tables.

## Step 3: Create Components (if needed)
- Place in `src/components/` or a subdirectory.
- Always use CSS variable utilities: `bg-accent`, `text-muted`, `border-border`, `bg-surface`.
- Use `lucide-react` for icons. Vietnamese UI strings.
- Touch feedback: `active:scale-95` or `active:scale-[0.98]` on all buttons.

## Step 4: Data Fetching
- **Reads**: use `supabase` from `src/lib/supabaseClient.ts` (anon key).
- **Business logic / pricing**: create a new Edge Function (Step 5).

## Step 5: Add a New Edge Function (if server-side logic needed)
1. Create `supabase/functions/{name}/deno.json`:
```json
{
  "imports": { "@supabase/supabase-js": "https://esm.sh/@supabase/supabase-js@2" },
  "compilerOptions": { "lib": ["deno.window"], "strict": true }
}
```
2. Create `supabase/functions/{name}/index.ts` following the `Deno.serve` + `corsHeaders` + `jsonResponse` pattern from existing functions.
3. Register in `supabase/config.toml`:
```toml
[functions.{name}]
enabled = true
verify_jwt = false
import_map = "./functions/{name}/deno.json"
entrypoint = "./functions/{name}/index.ts"
```
4. Deploy: `npx supabase functions deploy {name} --project-ref {project-ref}`
5. Invoke from frontend: `supabase.functions.invoke('{name}', { body: {...} })`

## Step 6: Build Check Before Committing
```bash
# Working directory: wc26-food-fe/
npm run build
npm run lint
```

---

# WORKFLOW 4: Updating Match Data (`src/data/matches.ts`)

The matches page uses static seed data (`seedMatches`). No live API yet.

1. Open `wc26-food-fe/src/data/matches.ts`.
2. Find match by `id` (e.g., `'m1'`).
3. Change `status` to `'LIVE'` or `'FINISHED'`.
4. Set `score` on `homeTeam` / `awayTeam` (e.g., `score: 2`). Set `score: null` for UPCOMING.
5. Matches auto-filter to correct tab: LIVE → "Hôm nay", UPCOMING → "Sắp tới", FINISHED → "Kết quả".

Type reference:
```typescript
interface Match {
  id: string;
  homeTeam: Team;  // { name, code, score: number|null, flag?: string }
  awayTeam: Team;
  status: 'UPCOMING' | 'LIVE' | 'FINISHED';
  matchDate: string;  // ISO 8601 +07:00, e.g. '2026-06-12T02:00:00+07:00'
  group: string;      // e.g. 'Bảng A'
}
```

---

# WORKFLOW 5: New Developer Onboarding

1. `cd wc26-food/wc26-food-fe`
2. `npm install`
3. Create `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://{project-ref}.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY={anon-key}
```
4. `npm run dev` → open `http://localhost:3000/test`
5. For mobile testing: `ngrok http 3000` (domain already in `next.config.ts` `allowedDevOrigins`)
6. Create test café at `/admin/qr`, scan QR on phone to test full ordering flow.

