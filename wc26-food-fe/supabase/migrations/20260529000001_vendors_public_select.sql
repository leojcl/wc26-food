CREATE POLICY "vendors_public_select"
ON vendors
FOR SELECT
USING (true);
