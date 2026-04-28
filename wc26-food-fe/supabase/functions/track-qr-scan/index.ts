import "@supabase/functions-js/edge-runtime.d.ts"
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

    if (!cafeId) {
      // No cafeId → still return success (non-blocking requirement)
      return jsonResponse({ success: true })
    }

    const supabase = createClient(
        // @ts-ignore
      Deno.env.get("SUPABASE_URL")!,
        // @ts-ignore
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    )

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
