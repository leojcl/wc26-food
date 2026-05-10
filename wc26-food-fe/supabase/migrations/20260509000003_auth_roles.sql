-- ============================================================
-- Multi-Vendor Auth: vendors, user_roles, RLS
-- Run in: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. vendors table
CREATE TABLE IF NOT EXISTS vendors (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  phone      TEXT,
  address    TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Add vendor_id to menu_items
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS vendor_id UUID REFERENCES vendors(id);

-- 3. user_roles: links auth.users → role + optional reference_id
CREATE TABLE IF NOT EXISTS user_roles (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL CHECK (role IN ('admin', 'cafe_owner', 'food_vendor')),
  reference_id UUID,        -- cafe_id (cafe_owner) | vendor_id (food_vendor) | NULL (admin)
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- 4. Trigger: sync role + reference_id → app_metadata so middleware reads from JWT without a DB query
CREATE OR REPLACE FUNCTION public.sync_role_to_jwt()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data =
    COALESCE(raw_app_meta_data, '{}'::jsonb) ||
    jsonb_build_object('role', NEW.role, 'reference_id', NEW.reference_id)
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_user_role_change ON public.user_roles;
CREATE TRIGGER on_user_role_change
  AFTER INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.sync_role_to_jwt();

-- ============================================================
-- RLS helper functions (read from JWT — no extra DB round-trip)
-- ============================================================

CREATE OR REPLACE FUNCTION public.auth_role()
RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT (auth.jwt() -> 'app_metadata' ->> 'role')::TEXT;
$$;

CREATE OR REPLACE FUNCTION public.auth_ref_id()
RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT (auth.jwt() -> 'app_metadata' ->> 'reference_id')::UUID;
$$;

-- ============================================================
-- Drop old permissive policies, replace with role-based ones
-- ============================================================

DROP POLICY IF EXISTS "orders_select_all"      ON orders;
DROP POLICY IF EXISTS "order_items_select_all"  ON order_items;
DROP POLICY IF EXISTS "customers_select_all"   ON customers;
DROP POLICY IF EXISTS "menu_items_select_all"  ON menu_items;
DROP POLICY IF EXISTS "qr_scan_select_all"     ON qr_scan;
DROP POLICY IF EXISTS "cafes_select_all"       ON cafes;
DROP POLICY IF EXISTS "cafes_insert_anon"      ON cafes;

-- orders
CREATE POLICY "orders_select" ON orders FOR SELECT USING (
  auth_role() = 'admin'
  OR (auth_role() = 'cafe_owner'   AND cafe_id = auth_ref_id())
  OR (auth_role() = 'food_vendor'  AND EXISTS (
    SELECT 1 FROM order_items oi
    JOIN  menu_items mi ON oi.menu_item_id = mi.id
    WHERE oi.order_id = orders.id AND mi.vendor_id = auth_ref_id()
  ))
);

-- order_items
CREATE POLICY "order_items_select" ON order_items FOR SELECT USING (
  auth_role() = 'admin'
  OR auth_role() = 'cafe_owner'
  OR (auth_role() = 'food_vendor' AND EXISTS (
    SELECT 1 FROM menu_items mi
    WHERE mi.id = order_items.menu_item_id AND mi.vendor_id = auth_ref_id()
  ))
);

-- customers: all authenticated roles
CREATE POLICY "customers_select" ON customers FOR SELECT USING (
  auth_role() IN ('admin', 'cafe_owner', 'food_vendor')
);

-- menu_items: publicly readable (checkout needs it); food_vendor can update own
CREATE POLICY "menu_items_select"        ON menu_items FOR SELECT USING (true);
CREATE POLICY "menu_items_update_vendor" ON menu_items FOR UPDATE USING (
  auth_role() = 'admin'
  OR (auth_role() = 'food_vendor' AND vendor_id = auth_ref_id())
);

-- qr_scan: admin sees all; cafe_owner sees their cafe only
CREATE POLICY "qr_scan_select" ON qr_scan FOR SELECT USING (
  auth_role() = 'admin'
  OR (auth_role() = 'cafe_owner' AND cafe_id = auth_ref_id())
);

-- cafes: public read (customer menu page), public insert (QR creation flow)
CREATE POLICY "cafes_select"      ON cafes FOR SELECT USING (true);
CREATE POLICY "cafes_insert_anon" ON cafes FOR INSERT WITH CHECK (true);

-- user_roles: admin only
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_roles_admin" ON user_roles FOR ALL USING (auth_role() = 'admin');

-- vendors: admin manages, food_vendor reads own
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vendors_select" ON vendors FOR SELECT USING (
  auth_role() = 'admin'
  OR (auth_role() = 'food_vendor' AND id = auth_ref_id())
);
CREATE POLICY "vendors_admin_write" ON vendors
  FOR ALL USING (auth_role() = 'admin') WITH CHECK (auth_role() = 'admin');

-- ============================================================
-- NOTE: After running this script, insert user roles manually:
--   INSERT INTO user_roles (user_id, role, reference_id)
--   VALUES ('<auth.users.id>', 'admin', NULL);
--
-- The trigger auto-syncs role to app_metadata, so the JWT
-- will carry the role on the user's NEXT login.
-- ============================================================
