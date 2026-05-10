export interface Cafe {
  id: string;
  name: string;
  slug: string;
  location: string;
  revenue_share: number;
  lat: number | null;
  lng: number | null;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  created_at: string;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  image_url: string;
  status: string;
}

export interface Order {
  id: string;
  cafe_id: string;
  customer_id: string;
  table_number: string;
  total_amount: number;
  status: string;
  note: string;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id: string;
  quantity: number;
  price: number;
}

export interface CartItem {
  menu_item_id: string;
  name: string;
  price: number;
  quantity: number;
  image_url: string;
}
