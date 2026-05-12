-- Allow food_vendor to update their own vendor row (e.g. is_open toggle)
DROP POLICY IF EXISTS "vendors_update_vendor" ON vendors;
CREATE POLICY "vendors_update_vendor" ON vendors
  FOR UPDATE
  USING    (auth_role() = 'food_vendor' AND id = auth_ref_id())
  WITH CHECK (auth_role() = 'food_vendor' AND id = auth_ref_id());
