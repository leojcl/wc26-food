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
