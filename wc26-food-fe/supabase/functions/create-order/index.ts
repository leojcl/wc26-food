
import { createClient } from "@supabase/supabase-js"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
}

const PHONE_REGEX = /^0[35789]\d{8}$/
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const RATE_LIMIT_SECONDS = 180
const GEO_RADIUS_METERS = 200

const isCoordinate = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= max

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

interface OrderItemInput {
  menuItemId: string
  quantity: number
}

interface CreateOrderBody {
  name: string
  phone: string
  cafeId: string
  tableNumber: string
  items: OrderItemInput[]
  note?: string
  lat?: number
  lng?: number
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  })
}

/**
 * Reusable Telegram Bot notification helper.
 * Sends an HTML-formatted message (escape user input with escapeHtml) to a chat via the Telegram Bot API.
 * The bot token is read from the TELEGRAM_BOT_TOKEN environment variable.
 * Throws on failure — callers are responsible for catching (fire-and-forget).
 */
async function sendTelegramNotification(message: string, chatId: string): Promise<void> {
  // @ts-ignore — Deno global
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN")
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set")
  if (!chatId) throw new Error("chatId is required")

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => "")
    throw new Error(`Telegram API error ${res.status}: ${detail}`)
  }
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.asin(Math.sqrt(a))
}

function isVendorClosed(vendors: { is_open: boolean } | { is_open: boolean }[] | null): boolean {
  if (vendors === null) return false
  if (Array.isArray(vendors)) return vendors.some((vendor) => vendor.is_open === false)
  return vendors.is_open === false
}

// @ts-ignore
Deno.serve(async (req: Request) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const body: CreateOrderBody = await req.json()
    const { name, phone, cafeId, tableNumber, items, note, lat, lng } = body

    // ── Validation ──────────────────────────────────────────────
    if ([name, phone, cafeId, tableNumber, note].some((v) => v != null && typeof v !== "string")) {
      return jsonResponse({ success: false, error: "Invalid field type" }, 400)
    }
    const normalizedPhone = (phone ?? "").replace(/[\s\-]/g, "")
    if (!normalizedPhone) {
      return jsonResponse({ success: false, error: "phone is required" }, 400)
    }
    if (!PHONE_REGEX.test(normalizedPhone)) {
      return jsonResponse({ success: false, error: "Invalid phone number format" }, 400)
    }
    if (!name?.trim()) {
      return jsonResponse({ success: false, error: "name is required" }, 400)
    }
    if (name.trim().length > 30) {
      return jsonResponse({ success: false, error: "name must be 30 characters or fewer" }, 400)
    }
    if (!cafeId || !UUID_REGEX.test(cafeId)) {
      return jsonResponse({ success: false, error: "A valid cafeId is required" }, 400)
    }
    if (!tableNumber?.trim()) {
      return jsonResponse({ success: false, error: "tableNumber is required" }, 400)
    }
    if (tableNumber.trim().length > 10) {
      return jsonResponse({ success: false, error: "tableNumber must be 10 characters or fewer" }, 400)
    }
    if (note && note.length > 200) {
      return jsonResponse({ success: false, error: "note must be 200 characters or fewer" }, 400)
    }
    if (!Array.isArray(items) || items.length === 0) {
      return jsonResponse({ success: false, error: "items must not be empty" }, 400)
    }
    if (items.length > 30) {
      return jsonResponse({ success: false, error: "Too many items" }, 400)
    }
    for (const item of items) {
      if (typeof item?.menuItemId !== "string" || !UUID_REGEX.test(item.menuItemId) || !Number.isInteger(item.quantity) || item.quantity <= 0) {
        return jsonResponse(
          { success: false, error: "Each item must have a valid menuItemId and quantity > 0" },
          400,
        )
      }
      if (item.quantity > 10) {
        return jsonResponse(
          { success: false, error: "Maximum quantity per item is 10" },
          400,
        )
      }
    }

    const uniqueMenuItemIds = new Set(items.map((item) => item.menuItemId))

    if (uniqueMenuItemIds.size !== items.length) {
      return jsonResponse({ success: false, error: "Duplicate menu items are not allowed" }, 400)
    }
    // ── Ordering window: 22:00 – 06:00 Vietnam time (UTC+7) ────
    const vtHour = (new Date().getUTCHours() + 7) % 24
    if (!(vtHour >= 22 || vtHour < 6)) {
      return jsonResponse(
          { success: false, error: "Vui lòng đặt món ăn vào khung giờ từ 10 giờ tối - 6 giờ sáng." },
          403,
      )
    }

    // ── Supabase service-role client ────────────────────────────

    const supabase = createClient(
      // @ts-ignore
      Deno.env.get("SUPABASE_URL")!,
      // @ts-ignore
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    )

    // ── Verify cafe exists + fetch geo coordinates ──────────────
    const { data: cafe, error: cafeError } = await supabase
      .from("cafes")
      .select("id, lat, lng")
      .eq("id", cafeId)
      .single()

    if (cafeError || !cafe) {
      return jsonResponse({ success: false, error: "Cafe not found" }, 404)
    }

    // ── Server-side geo validation ──────────────────────────────
    // Coordinates are client-reported, so this deters remote orders; it is not proof of presence.
    if (cafe.lat !== null && cafe.lng !== null) {
      if (!isCoordinate(lat, 90) || !isCoordinate(lng, 180)) {
        return jsonResponse({ success: false, error: "Location required for this cafe" }, 400)
      }
      const distance = haversineMeters(lat, lng, cafe.lat, cafe.lng)
      // Negated so that a NaN distance is rejected instead of slipping through
      if (!(distance <= GEO_RADIUS_METERS)) {
        return jsonResponse(
          { success: false, error: `You are ${Math.round(distance)}m from the cafe. Must be within ${GEO_RADIUS_METERS}m.` },
          403,
        )
      }
    }

    // ── Customer: find-or-create, race-safe via unique constraint ──
    let customerId: string
    const {data: existingCustomer} = await supabase
        .from("customers")
        .select("id")
        .eq("phone", normalizedPhone)
        .maybeSingle()

    if(existingCustomer){
      customerId = existingCustomer.id
    }else{
      const { data: newCustomer, error: insertErr } = await supabase
          .from("customers")
          .insert({ name: name.trim(), phone: normalizedPhone })
          .select("id")
          .single()
      if(insertErr){
        // Race condition: another concurrent request inserted first — re-fetch
        const { data: raceCustomer } = await supabase
            .from("customers")
            .select("id")
            .eq("phone", normalizedPhone)
            .maybeSingle()
        if (!raceCustomer) {
          return jsonResponse({ success: false, error: "Failed to resolve customer" }, 500)
        }
        customerId = raceCustomer.id
      }else{
        customerId = newCustomer.id
      }
    }

    const cutoff = new Date(Date.now() - RATE_LIMIT_SECONDS * 1000).toISOString()
    const { data: recentOrders, error: recentOrdersErr } = await supabase
        .from("orders")
        .select("id")
        .eq("customer_id", customerId)
        .gte("created_at", cutoff)
        .limit(1)
    // Fail closed: an unreadable rate limit must not become no rate limit
    if (recentOrdersErr) {
      return jsonResponse({ success: false, error: "Internal server error" }, 500)
    }
    if (recentOrders && recentOrders.length > 0) {
      return jsonResponse(
          { success: false, error: "Bạn vừa đặt món. Vui lòng đợi vài phút trước khi đặt tiếp nhé." },
          200,
      )
    }

    const { data: pendingOrders, error: pendingOrderErr } = await supabase
        .from("orders")
        .select("id")
        .eq("customer_id", customerId)
        .eq("cafe_id", cafeId)
        // .eq("table_number", tableNumber.trim())
        .eq("status", "PENDING")
        .limit(1)

    if (pendingOrderErr) {
      return jsonResponse({ success: false, error: "Internal server error" }, 500)
    }

    if (pendingOrders && pendingOrders.length > 0) {
      return jsonResponse(
          { success: false, error: "Bạn đã có đơn hàng đang chờ xác nhận. Vui lòng đợi quán xác nhận bạn nhé." },
          200,
      )
    }

    // ── Fetch menu items — NEVER trust frontend prices ──────────
    const menuItemIds = items.map((i) => i.menuItemId)

    const { data: menuItems, error: menuErr } = await supabase
      .from("menu_items")
      .select("id, name, price, status, vendors:vendor_id(is_open)")
      .in("id", menuItemIds)

    if (menuErr || !menuItems) {
      return jsonResponse(
        { success: false, error: "Failed to fetch menu items" },
        500,
      )
    }

    // Validate every requested item exists and is ACTIVE
    const menuMap = new Map(menuItems.map((m) => [m.id, m]))

    for (const item of items) {
      const mi = menuMap.get(item.menuItemId)
      if (!mi) {
        return jsonResponse(
          { success: false, error: `Menu item ${item.menuItemId} not found` },
          400,
        )
      }
      if (mi.status !== "ACTIVE") {
        return jsonResponse(
          {
            success: false,
            error: `Menu item ${item.menuItemId} is not available`,
          },
          400,
        )
      }
      // vendor closed check — vendor_id may be null (item has no vendor → allow)
      const vendors = (mi as unknown as { vendors: { is_open: boolean } | { is_open: boolean }[] | null }).vendors
      if (isVendorClosed(vendors)) {
        return jsonResponse(
            { success: false, error: "Quán đã đóng cửa, vui lòng chọn món khác." },
            200,
        )
      }
    }

    // ── Calculate total on server ───────────────────────────────
    const totalAmount = items.reduce((sum, item) => {
      const mi = menuMap.get(item.menuItemId)!
      return sum + mi.price * item.quantity
    }, 0)

    // ── Insert order ────────────────────────────────────────────
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        cafe_id: cafeId,
        customer_id: customerId,
        table_number: tableNumber.trim(),
        total_amount: totalAmount,
        status: "PENDING",
        note: note?.trim() || null,
      })
      .select("id")
      .single()

    if (orderErr || !order) {
      return jsonResponse(
        { success: false, error: "Failed to create order" },
        500,
      )
    }

    // ── Insert order_items (batch) ──────────────────────────────
    const orderItems = items.map((item) => ({
      order_id: order.id,
      menu_item_id: item.menuItemId,
      quantity: item.quantity,
      price: menuMap.get(item.menuItemId)!.price,
    }))

    const { error: orderItemsErr } = await supabase
      .from("order_items")
      .insert(orderItems)

    if (orderItemsErr) {
      // Rollback: delete the order we just created
      await supabase.from("orders").delete().eq("id", order.id)
      return jsonResponse(
        { success: false, error: "Failed to save order items" },
        500,
      )
    }

    // ── Notify vendor on Telegram (fire-and-forget, non-blocking) ──
    // @ts-ignore — Deno global
    const vendorChatId = Deno.env.get("TELEGRAM_CHAT_ID") ?? ""
    if (vendorChatId) {
      const itemLines = items
        .map((item) => {
          const mi = menuMap.get(item.menuItemId)!
          return `   • ${escapeHtml(mi.name)} x${item.quantity}`
        })
        .join("\n")
      const formattedTotal = `${totalAmount.toLocaleString("vi-VN")}đ`
      const shortOrderId = String(order.id).slice(0, 8)
      const message =
        `🚨 <b>ĐƠN HÀNG MỚI!</b> 🚨\n\n` +
        `🧾 Mã đơn: #${shortOrderId}\n` +
        `👤 Khách: ${escapeHtml(name.trim())} - ${normalizedPhone}\n` +
        `🪑 Bàn: ${escapeHtml(tableNumber.trim())}\n` +
        `🍽️ Món ăn:\n${itemLines}\n` +
        (note?.trim() ? `📝 Ghi chú: ${escapeHtml(note.trim())}\n` : "") +
        `💰 Tổng tiền: <b>${formattedTotal}</b>`

      // Run after the response is sent so checkout latency is unaffected.
      // EdgeRuntime.waitUntil keeps the isolate alive until the fetch settles.
      const notify = sendTelegramNotification(message, vendorChatId).catch((err) => {
        console.error("Telegram notification failed:", err)
      })
      // @ts-ignore — EdgeRuntime global (Supabase Edge Functions)
      if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) {
        // @ts-ignore
        EdgeRuntime.waitUntil(notify)
      }
    }

    // ── Success ─────────────────────────────────────────────────
    return jsonResponse({
      success: true,
      orderId: order.id,
      totalAmount,
    })
  } catch (_err) {
    return jsonResponse(
      { success: false, error: "Internal server error" },
      500,
    )
  }
})
