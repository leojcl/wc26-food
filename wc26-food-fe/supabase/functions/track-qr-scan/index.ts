// @ts-ignore
import { createClient } from "@supabase/supabase-js"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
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
    const { cafeId } = await req.json()
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!cafeId || typeof cafeId != 'string' || !UUID.test(cafeId)) {
      // No cafeId → still return success (non-blocking requirement)
      return jsonResponse({ success: true })
    }

    const supabase = createClient(
        // @ts-ignore
      Deno.env.get("SUPABASE_URL")!,
        // @ts-ignore
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    )

    const { data: cafe } = await supabase.from("cafes").select("id").eq("id", cafeId).maybeSingle()
    if (!cafe) return jsonResponse({ success: true })

    // Insert QR scan record — ignore errors per spec
    await supabase
      .from("qr_scan")
      .insert({ cafe_id: cafeId, customer_id: null })

    return jsonResponse({ success: true })
  } catch (_err) {
    // Never throw — always return success
    return jsonResponse({ success: true })
  }
})
