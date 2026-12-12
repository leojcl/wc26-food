// @ts-ignore
import { createClient } from '@supabase/supabase-js';

// @ts-ignore
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? '';

const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// @ts-ignore
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    // C1: Validate caller — must be admin or food_vendor
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return jsonResponse({ success: false, error: 'Unauthorized' }, 401);
    }
    const token = authHeader.replace('Bearer ', '');

    const authClient = createClient(
      // @ts-ignore
      Deno.env.get('SUPABASE_URL')!,
      // @ts-ignore
      Deno.env.get('SUPABASE_ANON_KEY')!,
    );
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) {
      return jsonResponse({ success: false, error: 'Unauthorized' }, 401);
    }
    const role = user.app_metadata?.role;
    if (role !== 'admin' && role !== 'food_vendor') {
      return jsonResponse({ success: false, error: 'Forbidden' }, 403);
    }

    // guard misconfigured food_vendor accounts
    const referenceId: string | undefined = user.app_metadata?.reference_id;

    // food_vendor MUST have a reference_id; without it the account is misconfigured
    if(role === 'food_vendor' && !referenceId){
      return jsonResponse({ success: false, error: 'Forbidden'}, 403);
    }

    const { orderId } = await req.json();

    if (!orderId || typeof orderId !== 'string') {
      return jsonResponse({ success: false, error: 'orderId is required' }, 400);
    }

    const supabase = createClient(
      // @ts-ignore
      Deno.env.get('SUPABASE_URL')!,
      // @ts-ignore
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select('id, status')
      .eq('id', orderId)
      .single();

    if (fetchError || !order) {
      return jsonResponse({ success: false, error: 'Order not found' }, 404);
    }

    // Ownership guard — food_vendor may only confirm orders that contain their items
    if (role === 'food_vendor') {
      const { data: ownedItems, error: ownershipError } = await supabase
          .from('order_items')
          .select('id, menu_items!inner(vendor_id)')
          .eq('order_id', orderId)
          .eq('menu_items.vendor_id', referenceId!)
          .limit(1);

      if (ownershipError || !ownedItems || ownedItems.length === 0) {
        return jsonResponse({ success: false, error: 'Forbidden' }, 403);
      }
    }

    if (order.status !== 'PENDING') {
      return jsonResponse({ success: false, error: 'Order is not PENDING' }, 409);
    }

    // Re-check the status in the UPDATE itself so concurrent requests confirm only once
    const { data: updated, error: updateError } = await supabase
      .from('orders')
      .update({ status: 'CONFIRMED' })
      .eq('id', orderId)
      .eq('status', 'PENDING')
      .select('id');

    if (updateError) {
      return jsonResponse({ success: false, error: 'Failed to confirm order' }, 500);
    }

    if (!updated || updated.length === 0) {
      return jsonResponse({ success: false, error: 'Order is not PENDING' }, 409);
    }

    return jsonResponse({ success: true, orderId });
  } catch (_err) {
    return jsonResponse({ success: false, error: 'Internal server error' }, 500);
  }
});
