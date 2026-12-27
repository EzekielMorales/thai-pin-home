export type PropertyCategory = "dorm" | "apartment" | "house" | "condo" | "daily";

export const CATEGORY_LABELS: Record<PropertyCategory, string> = {
  dorm: "หอพัก",
  apartment: "อพาร์ทเม้นท์",
  house: "บ้านเช่า / ทาวน์โฮม",
  condo: "คอนโดมิเนียม",
  daily: "ที่พักรายวัน",
};

export const AMENITY_OPTIONS = [
  "แอร์",
  "เฟอร์นิเจอร์ครบ",
  "ฟรี Wi-Fi",
  "ที่จอดรถ",
  "เครื่องซักผ้า",
  "คีย์การ์ด / รปภ.",
  "เลี้ยงสัตว์ได้",
  "ใกล้มหาลัย / รถไฟฟ้า",
] as const;

export type UserRole = "owner" | "admin";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export type PinStatus = "pending" | "active" | "rejected" | "suspended";

export interface PropertyPin {
  id: string;
  owner_id: string;
  title: string;
  category: PropertyCategory;
  price: number;
  price_unit: "month" | "day";
  province: string;
  address: string;
  lat: number;
  lng: number;
  description: string;
  phone: string;
  line_id: string;
  amenities: string[];
  images: string[];
  status: PinStatus;
  is_available: boolean;
  expires_at: string | null;
  reject_reason: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentType = "new" | "renewal";
export type PaymentStatus = "pending" | "approved" | "rejected";

export interface PaymentRecord {
  id: string;
  pin_id: string;
  owner_id: string;
  type: PaymentType;
  amount: number;
  slip_url: string;
  status: PaymentStatus;
  reject_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  pin?: PropertyPin;
  owner?: UserProfile;
}

export interface SystemSettings {
  id: number;
  monthly_price: number;
  promptpay_id: string;
  account_name: string;
  bank_name: string;
  custom_qr_url: string | null;
}

export type AreaFilterMode = "country" | "province" | "radius";
