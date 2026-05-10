-- W1: Restrict cafes INSERT to authenticated admin only
-- Previously "cafes_insert_anon" allowed any unauthenticated user to insert

DROP POLICY IF EXISTS "cafes_insert_anon"  ON cafes;
DROP POLICY IF EXISTS "cafes_insert_admin" ON cafes;

CREATE POLICY "cafes_insert_admin" ON cafes
  FOR INSERT
  WITH CHECK (auth_role() = 'admin');
