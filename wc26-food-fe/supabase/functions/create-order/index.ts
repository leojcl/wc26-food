import "@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "@supabase/supabase-js"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
}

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

// @ts-ignore
Deno.serve(async (req: Request) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const body: CreateOrderBody = await req.json()
    const { name, phone, cafeId, tableNumber, items, note } = body

    // ── Validation ──────────────────────────────────────────────
    if (!phone?.trim()) {
      return jsonResponse({ success: false, error: "phone is required" }, 400)
    }
    if (!cafeId?.trim()) {
      return jsonResponse({ success: false, error: "cafeId is required" }, 400)
    }
    if (!tableNumber?.trim()) {
      return jsonResponse(
        { success: false, error: "tableNumber is required" },
        400,
      )
    }
    if (!Array.isArray(items) || items.length === 0) {
      return jsonResponse(
        { success: false, error: "items must not be empty" },
        400,
      )
    }
    for (const item of items) {
      if (!item.menuItemId || !item.quantity || item.quantity <= 0) {
        return jsonResponse(
          {
            success: false,
            error: "Each item must have a valid menuItemId and quantity > 0",
          },
          400,
        )
      }
    }

    // ── Supabase service-role client ────────────────────────────
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    )

    // ── Verify cafe exists ──────────────────────────────────────
    const { data: cafe, error: cafeError } = await supabase
      .from("cafes")
      .select("id")
      .eq("id", cafeId)
      .single()

    if (cafeError || !cafe) {
      return jsonResponse({ success: false, error: "Cafe not found" }, 404)
    }

    // ── Customer: find or create by phone ───────────────────────
    const { data: existingCustomer } = await supabase
      .from("customers")
      .select("id")
      .eq("phone", phone.trim())
      .single()

    let customerId: string

    if (existingCustomer) {
      customerId = existingCustomer.id
    } else {
      const { data: newCustomer, error: customerErr } = await supabase
        .from("customers")
        .insert({ name: (name || "").trim(), phone: phone.trim() })
        .select("id")
        .single()

      if (customerErr || !newCustomer) {
        return jsonResponse(
          { success: false, error: "Failed to create customer" },
          500,
        )
      }
      customerId = newCustomer.id
    }

    // ── Fetch menu items — NEVER trust frontend prices ──────────
    const menuItemIds = items.map((i) => i.menuItemId)

    const { data: menuItems, error: menuErr } = await supabase
      .from("menu_items")
      .select("id, price, status")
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
