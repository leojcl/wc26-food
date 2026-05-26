scripts to execute postgreSQL: 
========================== table design 
-- 1. cafes
CREATE TABLE cafes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  location TEXT,
  revenue_share NUMERIC DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc+7'::text, now())
);

-- 2. menu_items
CREATE TABLE menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  price NUMERIC NOT NULL,
  image_url TEXT,
  status TEXT DEFAULT 'ACTIVE'
);

-- 3. customers
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc+7'::text, now())
);

-- 4. orders
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cafe_id UUID REFERENCES cafes(id),
  customer_id UUID REFERENCES customers(id),
  table_number TEXT,
  total_amount NUMERIC,
  status TEXT DEFAULT 'PENDING',
  note TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc+7'::text, now())
);

-- 5. order_items
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES menu_items(id),
  quantity INT NOT NULL,
  price NUMERIC NOT NULL
);

-- 6. qr_scan
CREATE TABLE qr_scan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cafe_id UUID REFERENCES cafes(id),
  customer_id UUID REFERENCES customers(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc+7'::text, now())
);

==========================index design

CREATE INDEX idx_orders_cafe_id ON orders(cafe_id);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_qr_scan_cafe_id ON qr_scan(cafe_id);

==========================enable row level security
-- ============================================================
-- Enable Row Level Security for wc26-food
-- Run this in: Supabase Dashboard → SQL Editor
-- After running: all direct anon writes to orders/order_items
-- are blocked. Only Edge Functions (service role) can write.
-- ============================================================

-- orders: allow read for everyone, block anon writes
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_select_all"  ON orders FOR SELECT USING (true);
-- No INSERT/UPDATE/DELETE policy → only service role (Edge Functions) can write

-- order_items: allow read, block anon writes
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "order_items_select_all" ON order_items FOR SELECT USING (true);

-- customers: allow read, block anon writes
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "customers_select_all" ON customers FOR SELECT USING (true);

-- menu_items: allow read, block anon writes
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "menu_items_select_all" ON menu_items FOR SELECT USING (true);

-- qr_scan: allow read, block anon writes
ALTER TABLE qr_scan ENABLE ROW LEVEL SECURITY;
CREATE POLICY "qr_scan_select_all" ON qr_scan FOR SELECT USING (true);

-- cafes: allow read + anon insert (needed for /admin/qr QR creation page)
ALTER TABLE cafes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cafes_select_all"  ON cafes FOR SELECT USING (true);
CREATE POLICY "cafes_insert_anon" ON cafes FOR INSERT WITH CHECK (true);

==========================change TIMESTAMP
ALTER DATABASE postgres SET timezone TO 'Asia/Ho_Chi_Minh';

select now();

select version();


========================== Design for multi vendor and RBAC and role level sercurity

ALTER TABLE cafes ADD COLUMN lat FLOAT8;
ALTER TABLE cafes ADD COLUMN lng FLOAT8;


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

==============================================User role assignemnt

-- Admin
INSERT INTO user_roles (user_id, role, reference_id)
VALUES ('830d1dea-c97a-4b20-bbfd-a4af47084976', 'admin', NULL);

-- Cafe owner (reference_id = cafe UUID from cafes table)
INSERT INTO user_roles (user_id, role, reference_id)
VALUES ('2e93e210-0950-4220-bbac-d40cfa141380', 'cafe_owner', '0fea4bb2-8c12-423f-b25e-1ef89b811420');

-- Food vendor (reference_id = vendor UUID from vendors table)
INSERT INTO user_roles (user_id, role, reference_id)
VALUES ('9e132384-4469-4b1c-b5a8-301dc615cd32', 'food_vendor', '2ea6d060-a3ed-4ea0-b82a-46ae5b338ad3');


============================================== check active menu_items with vendors open status

SELECT 
  m.*, 
  v.is_open 
FROM 
  menu_items m
JOIN 
  vendors v ON m.vendor_id = v.id
WHERE 1=1
 
  AND m.status = 'ACTIVE';


postgresql://postgres.jqkaibxsmbihbnqypmlf:[YOUR-PASSWORD]@aws-1-ap-south-1.pooler.supabase.com:6543/postgres

