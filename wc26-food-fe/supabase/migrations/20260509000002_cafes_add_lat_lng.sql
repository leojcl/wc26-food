-- ============================================================
-- Add GPS coordinates to cafes table for geolocation validation
-- Run this in: Supabase Dashboard → SQL Editor
-- After running: set lat/lng for each cafe via Table Editor
-- ============================================================

ALTER TABLE cafes ADD COLUMN lat FLOAT8;
ALTER TABLE cafes ADD COLUMN lng FLOAT8;
