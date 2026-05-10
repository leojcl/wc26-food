-- ============================================================
-- Set database timezone to Vietnam (UTC+7)
-- Run this in: Supabase Dashboard → SQL Editor
--
-- Effect: all timestamptz columns (created_at on cafes,
-- customers, orders, qr_scan) will be returned and displayed
-- as UTC+7 when queried. Internally PostgreSQL still stores
-- in UTC — only the display/return offset changes.
-- ============================================================

ALTER DATABASE postgres SET timezone TO 'Asia/Ho_Chi_Minh';
