-- Base tables. These were first created by hand in the SQL editor, so every
-- statement is idempotent: a no-op on the original project, a full setup on a new one.

CREATE TABLE IF NOT EXISTS cafes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT UNIQUE,
  location      TEXT,
  revenue_share NUMERIC DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name      TEXT NOT NULL,
  price     NUMERIC NOT NULL,
  image_url TEXT,
  status    TEXT DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS customers (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT,
  phone      TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cafe_id      UUID REFERENCES cafes(id),
  customer_id  UUID REFERENCES customers(id),
  table_number TEXT,
  total_amount NUMERIC,
  status       TEXT DEFAULT 'PENDING',
  note         TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     UUID REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES menu_items(id),
  quantity     INT NOT NULL,
  price        NUMERIC NOT NULL
);

CREATE TABLE IF NOT EXISTS qr_scan (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cafe_id     UUID REFERENCES cafes(id),
  customer_id UUID REFERENCES customers(id),
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_cafe_id    ON orders(cafe_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_qr_scan_cafe_id   ON qr_scan(cafe_id);
