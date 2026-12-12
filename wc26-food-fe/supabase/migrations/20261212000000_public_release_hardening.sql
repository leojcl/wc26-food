-- Deploy the matching frontend BEFORE this migration: older builds read cafes
-- with select('*'), which the column grants in step 3 reject.

-- 1. Scope order_items for cafe owners ---------------------------------------
-- Previously any cafe_owner could read every cafe's order items.
-- The lookup is SECURITY DEFINER because the orders policy already reads
-- order_items; a plain subquery here would recurse. It lives in a private
-- schema so it is not exposed through the API.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

CREATE OR REPLACE FUNCTION private.order_is_in_own_cafe(p_order_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = p_order_id AND o.cafe_id = public.auth_ref_id()
  );
$$;

DROP POLICY IF EXISTS "order_items_select" ON order_items;
CREATE POLICY "order_items_select" ON order_items FOR SELECT USING (
  auth_role() = 'admin'
  OR (auth_role() = 'cafe_owner' AND private.order_is_in_own_cafe(order_id))
  OR (auth_role() = 'food_vendor' AND EXISTS (
    SELECT 1 FROM menu_items mi
    WHERE mi.id = order_items.menu_item_id AND mi.vendor_id = auth_ref_id()
  ))
);

-- 2. Scope customer PII -------------------------------------------------------
-- Previously any staff account could read every customer's name and phone.
-- The subquery runs under the caller's own orders policy, so staff see only
-- customers who have an order they are allowed to see.
DROP POLICY IF EXISTS "customers_select" ON customers;
CREATE POLICY "customers_select" ON customers FOR SELECT USING (
  auth_role() = 'admin'
  OR (
    auth_role() IN ('cafe_owner', 'food_vendor')
    AND EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = customers.id)
  )
);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id   ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- 3. Hide business data on publicly readable tables ---------------------------
-- RLS filters rows, not columns. These tables must stay readable by customers,
-- so vendor phone/address and the cafe revenue share are withheld by column.
REVOKE SELECT ON vendors FROM anon, authenticated;
GRANT SELECT (id, name, is_open, created_at) ON vendors TO anon, authenticated;

REVOKE SELECT ON cafes FROM anon, authenticated;
GRANT SELECT (id, name, slug, location, lat, lng, created_at) ON cafes TO anon, authenticated;

-- 4. Revoke access when a role is removed -------------------------------------
-- The sync trigger only handled INSERT/UPDATE, so deleting a user_roles row
-- left the role in app_metadata forever. Issued JWTs still last until expiry.
CREATE OR REPLACE FUNCTION public.clear_role_from_jwt()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data = raw_app_meta_data - 'role' - 'reference_id'
  WHERE id = OLD.user_id;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_user_role_delete ON public.user_roles;
CREATE TRIGGER on_user_role_delete
  AFTER DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.clear_role_from_jwt();

-- 5. Correct created_at defaults ----------------------------------------------
-- timezone('utc+7', now()) uses the POSIX sign convention, i.e. UTC MINUS 7.
-- Rows were stamped hours in the past, so the 3-minute order rate limit in
-- create-order never matched. Existing rows are left unchanged.
ALTER TABLE cafes     ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE customers ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE orders    ALTER COLUMN created_at SET DEFAULT now();
ALTER TABLE qr_scan   ALTER COLUMN created_at SET DEFAULT now();
