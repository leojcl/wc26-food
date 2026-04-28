@AGENTS.md
You are an expert Next.js (App Router), TypeScript, Tailwind CSS, and Supabase developer.
We are building a lightning-fast, mobile-first MVP: A QR-code based ordering food  system for cafes to capitalize on the upcoming FIFA WC 2026

- Scan QR -> view menu ->  order food -> checkout -> enter info
- UI must be modern, clean, and optimized for mobile usage
- Focus on speed, simplicity, and usability

UI/UX Design:

- Mobile-First Paradigm: 99% of users will access this via scanning a QR code on their phones. The UI MUST be optimized for mobile screens (touch-friendly buttons, bottom sheets for cart, legible typography).

- Aesthetic: Modern, clean, high-conversion. Use a subtle sports/energy vibe (it's for a football tournament season) but keep the food ordering experience appetizing.

- UI must look GOOD

- UX must be SMOOTH

- Code must be CLEAN

Extra Guidance:
- Think like a food ordering app designer
- User is standing in a cafe → must order fast
- Avoid unnecessary steps


Product Context

This is an MVP product with the following flows:

1. Menu Page:
- Fetch cafe details via slug.

- Fetch menu_items where status is 'ACTIVE'.

- Display items in a clean grid/list with "Add to Cart" buttons.

- Each item:
  image
  name
  price
  add button

2. Cart / Order Page:
- Use Zustand to create a useCartStore.

- Store: menu_item_id, name, price, quantity.

- Implement floating bottom bar summarizing cart total and a "Checkout" button.

3. Checkout Flow:

- Form asking for: name, phone, table_number, note.

Transaction Logic (Sequential Supabase Inserts):

- UPSERT/Check if phone exists in customers. If not, insert and get customer_id.

- Insert into orders (with cafe_id, customer_id, table_number, total_amount, note) and get order_id.

- Iterate cart items and insert multiple rows into order_items.

- Show a beautiful Success Screen post-checkout.


Database Schema (Supabase)

You MUST strictly follow this schema:

cafes:
id (uuid)
name
slug
location
revenue_share
created_at
customers:
id
name
phone
created_at
menu_items:
id
name
price
image_url
status
orders:
id
cafe_id
customer_id
table_number
total_amount
status
note
created_at
order_items:
id
order_id
menu_item_id
quantity
price
qr_scan:
id
cafe_id
customer_id
created_at


Technical Constraints:
- Using Next.js (App Router)
- Using Supabase as DB + backend
- Supabase Edge Functions (Deno + TypeScript) for server-side logic
- Frontend calls Edge Functions directly (no traditional backend)
- Do not over-engineer


Edge Functions (supabase/functions/):

Runtime: Deno — each function has its own deno.json import map.
Config: supabase/config.toml (verify_jwt = false for public access).
Env vars available at runtime: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.

1. create-order
   - POST { name, phone, cafeId, tableNumber, items: [{ menuItemId, quantity }], note? }
   - Validates input (phone required, items non-empty, quantity > 0)
   - Finds or creates customer by phone
   - Fetches menu_items from DB — NEVER trusts frontend prices
   - Validates all items exist and status = ACTIVE
   - Calculates total_amount server-side
   - Inserts order + order_items (batch)
   - Rollback: deletes order if order_items insert fails
   - Returns { success, orderId, totalAmount }

2. track-qr-scan
   - POST { cafeId }
   - Inserts into qr_scan (customer_id = null)
   - Non-blocking: never throws, always returns { success: true }
   - Minimal logic, no heavy validation


Dashboard Pages:

4. Admin Order Management (/admin):
   - View all orders with customer info, phone (clickable tel:), table, cafe, items summary
   - Revenue summary card (confirmed orders only)
   - Pending/confirmed count cards
   - "Confirm Order" button for PENDING orders → updates status to CONFIRMED
   - Manual refresh button (no real-time)
   - Supabase query: orders joined with customers, cafes, order_items → menu_items
   - No auth, no pagination (MVP)

5. Cafe Owner Dashboard (/cafe-dashboard?cafeId=xxx):
   - Reads cafeId from URL query param
   - Timeframe: last 7 days
   - Metrics cards: QR scans count, confirmed orders count, total revenue, conversion rate
   - Recent 5 confirmed orders list
   - Manual refresh button (no real-time)
   - Supabase queries: qr_scan count, orders aggregation, orders with customers join


6. World Cup Matches Page (/matches):
   - Dark theme with WC 2026 branding (teal/emerald accents)
   - Tabs: Today / Upcoming / Results (client-side filter, no reload)
   - Match cards showing: team flags (emoji), names, codes, score, status, venue, group
   - Status badges: UPCOMING (teal), LIVE (red pulsing dot), FINISHED (gray FT)
   - Matches grouped by date with visual separators
   - Manual refresh button (simulated — replace with real API later)
   - Seed data in src/data/matches.ts (Match, Team types exported)
   - Components: src/components/matches/{MatchCard, TabSwitcher, StatusBadge}
   - CTA at bottom: "Đặt Món Ngay" linking back to food ordering
   - Mobile-first, no real-time, no WebSocket


7. QR Creation Page (/admin/qr):
   - Navigate from Admin page via "Tạo QR Cafe" button
   - Form: name, slug, location, revenue_share
   - Validates required fields + slug uniqueness (checks Supabase before insert)
   - Auto-generates slug from name on blur (Vietnamese-safe transliteration)
   - On submit: inserts into cafes table, generates QR pointing to /cafe/{slug}
   - QR Code: branded with green border, football logo overlay, "Scan để đặt món ⚽" text
   - Download QR as PNG for printing
   - Shows success state with QR preview + cafe info
   - "Tạo QR cho quán khác" button to reset form
   - Uses qrcode library (npm) for canvas-based QR generation
   - Reusable components: src/components/admin/{FormInput, SubmitButton, QRGenerator, QRPreviewCard}


Important Notes:
- Do NOT redesign database
- Do NOT add new fields
- Work with current schema only
- Do NOT trust frontend data (prices, totals)
- Use service-role client in Edge Functions for DB access
- Dashboard pages use anon key (read-only + status updates)

Output Expectation:
- Clean Next.js pages
- Reusable components
- Beautiful UI
- Production-like structure