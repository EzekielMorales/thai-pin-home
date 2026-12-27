import {
  PaymentRecord,
  PropertyPin,
  SystemSettings,
  UserProfile,
} from "@/types";

export function makeSampleSlipDataUrl(amount: number, payer: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="620" viewBox="0 0 460 620">
    <rect width="460" height="620" rx="24" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3"/>
    <rect x="0" y="0" width="460" height="110" rx="24" fill="#059669" />
    <text x="230" y="52" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="24" font-weight="700">โอนเงินสำเร็จ (สลิปตัวอย่าง)</text>
    <text x="230" y="84" text-anchor="middle" fill="#d1fae5" font-family="sans-serif" font-size="16">Thai Pin Home PromptPay</text>
    <text x="40" y="175" fill="#64748b" font-family="sans-serif" font-size="16">ผู้โอน</text>
    <text x="40" y="205" fill="#0f172a" font-family="sans-serif" font-size="20" font-weight="700">${payer}</text>
    <line x1="40" y1="235" x2="420" y2="235" stroke="#e2e8f0" stroke-width="2" />
    <text x="40" y="275" fill="#64748b" font-family="sans-serif" font-size="16">ผู้รับเงิน</text>
    <text x="40" y="305" fill="#0f172a" font-family="sans-serif" font-size="20" font-weight="700">Thai Pin Home (ค่าปักหมุดรายเดือน)</text>
    <line x1="40" y1="335" x2="420" y2="335" stroke="#e2e8f0" stroke-width="2" />
    <text x="40" y="395" fill="#64748b" font-family="sans-serif" font-size="18">จำนวนเงิน</text>
    <text x="420" y="398" text-anchor="end" fill="#059669" font-family="sans-serif" font-size="32" font-weight="800">${amount.toFixed(
      2
    )} บาท</text>
    <rect x="40" y="455" width="380" height="110" rx="14" fill="#ecfdf5" stroke="#a7f3d0" />
    <text x="230" y="505" text-anchor="middle" fill="#065f46" font-family="sans-serif" font-size="16" font-weight="600">Ref: TPH-DEMO-20261227</text>
    <text x="230" y="535" text-anchor="middle" fill="#047857" font-family="sans-serif" font-size="14">สแกนตรวจสอบยอดเงินสำหรับ Admin</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEMO_OWNER_PROFILE: UserProfile = {
  id: "demo-owner-1",
  email: "owner@thaipinhome.demo",
  full_name: "คุณสมชาย ใจดี (เจ้าของหอพัก)",
  phone: "081-234-5678",
  role: "owner",
  created_at: new Date(Date.now() - 40 * 86400000).toISOString(),
};

export const DEMO_ADMIN_PROFILE: UserProfile = {
  id: "demo-admin-1",
  email: "admin@thaipinhome.demo",
  full_name: "แอดมิน ตรวจสลิป (Admin)",
  phone: "089-999-9999",
  role: "admin",
  created_at: new Date(Date.now() - 90 * 86400000).toISOString(),
};

export const INITIAL_DEMO_SETTINGS: SystemSettings = {
  id: 1,
  monthly_price: 99,
  promptpay_id: "0837392007",
  account_name: "สุภษิต มีเดชา",
  bank_name: "ธนาคารกรุงไทย เลขบัญชี 662-4-16912-5",
  custom_qr_url: null,
};

export function createInitialDemoPins(): PropertyPin[] {
  const now = Date.now();
  const day = 86400000;

  return [
    {
      id: "pin-bkk-1",
      owner_id: "demo-owner-1",
      title: "บ้านสบาย เรสซิเดนซ์ รัชดา-ห้วยขวาง",
      category: "dorm",
      price: 4500,
      price_unit: "month",
      province: "กรุงเทพมหานคร",
      address: "ซอยรัชดาภิเษก 14 ใกล้ MRT ห้วยขวาง 450 เมตร",
      lat: 13.7786,
      lng: 100.5736,
      description:
        "หอพักสะอาด ปลอดภัย เข้าออกด้วยระบบคีย์การ์ด เฟอร์นิเจอร์บิวท์อินครบ ตู้ เตียง 5 ฟุต โต๊ะทำงาน แอร์ประหยัดไฟเบอร์ 5 เดินไป MRT ห้วยขวางได้ใน 5 นาที มีเซเว่นหน้าปากซอย",
      phone: "081-234-5678",
      line_id: "@baansabai_ratchada",
      amenities: [
        "แอร์",
        "เฟอร์นิเจอร์ครบ",
        "ฟรี Wi-Fi",
        "เครื่องซักผ้า",
        "คีย์การ์ด / รปภ.",
        "ใกล้มหาลัย / รถไฟฟ้า",
      ],
      images: [
        "/demo/room1.jpg",
        "/demo/bedroom1.jpg",
        "/demo/bath1.jpg",
        "/demo/condo1.jpg",
      ],
      status: "active",
      is_available: true,
      expires_at: new Date(now + 24 * day).toISOString(),
      reject_reason: null,
      created_at: new Date(now - 6 * day).toISOString(),
      updated_at: new Date(now - 6 * day).toISOString(),
    },
    {
      id: "pin-bkk-2",
      owner_id: "demo-owner-2",
      title: "ลาดกระบัง กรีนวิลล์ หอพักนักศึกษา",
      category: "dorm",
      price: 3500,
      price_unit: "month",
      province: "กรุงเทพมหานคร",
      address: "ซอยฉลองกรุง 1 ใกล้ สจล. (KMITL)",
      lat: 13.7292,
      lng: 100.7756,
      description:
        "หอพักนักศึกษาบรรยากาศร่มรื่น เงียบสงบ มีที่จอดมอเตอร์ไซค์ในร่ม ฟรีอินเทอร์เน็ตความเร็วสูง ค่าน้ำเหมา 100 บาท ค่าไฟตามมิเตอร์การไฟฟ้า",
      phone: "086-555-1212",
      line_id: "greenville_kmitl",
      amenities: [
        "แอร์",
        "เฟอร์นิเจอร์ครบ",
        "ฟรี Wi-Fi",
        "ที่จอดรถ",
        "ใกล้มหาลัย / รถไฟฟ้า",
      ],
      images: ["/demo/bedroom2.jpg", "/demo/studio1.jpg", "/demo/bath1.jpg"],
      status: "active",
      is_available: true,
      expires_at: new Date(now + 18 * day).toISOString(),
      reject_reason: null,
      created_at: new Date(now - 12 * day).toISOString(),
      updated_at: new Date(now - 12 * day).toISOString(),
    },
    {
      id: "pin-pathum-1",
      owner_id: "demo-owner-2",
      title: "เดอะ พาร์ค อพาร์ทเม้นท์ ม.ธรรมศาสตร์ รังสิต",
      category: "apartment",
      price: 5200,
      price_unit: "month",
      province: "ปทุมธานี",
      address: "คลองหลวง ใกล้ประตูเชียงราก มธ.รังสิต",
      lat: 14.0695,
      lng: 100.6061,
      description:
        "อพาร์ทเม้นท์เปิดใหม่สไตล์มินิมอล ห้องกว้าง 28 ตร.ม. แยกโซนเปียกแห้ง มีรถตู้รับส่งหน้ามหาลัย เลี้ยงแมวระบบปิดได้",
      phone: "089-777-4321",
      line_id: "@thepark_tu",
      amenities: [
        "แอร์",
        "เฟอร์นิเจอร์ครบ",
        "ฟรี Wi-Fi",
        "ที่จอดรถ",
        "คีย์การ์ด / รปภ.",
        "เลี้ยงสัตว์ได้",
      ],
      images: ["/demo/room2.jpg", "/demo/room5.jpg", "/demo/condo1.jpg"],
      status: "active",
      is_available: true,
      expires_at: new Date(now + 21 * day).toISOString(),
      reject_reason: null,
      created_at: new Date(now - 9 * day).toISOString(),
      updated_at: new Date(now - 9 * day).toISOString(),
    },
    {
      id: "pin-cnx-1",
      owner_id: "demo-owner-1",
      title: "นิมมาน โคซี่ โฮม เชียงใหม่",
      category: "condo",
      price: 7500,
      price_unit: "month",
      province: "เชียงใหม่",
      address: "ถ.ศิริมังคลาจารย์ ต.สุเทพ ใกล้มช. และนิมมาน",
      lat: 18.7965,
      lng: 98.9685,
      description:
        "คอนโดพร้อมเข้าอยู่ วิวดอยสุเทพ เครื่องซักผ้าในห้อง ไมโครเวฟ ตู้เย็น 2 ประตู สัญญาขั้นต่ำ 6 เดือน หิ้วกระเป๋าเข้าอยู่ได้เลย",
      phone: "081-234-5678",
      line_id: "nimman_cozy",
      amenities: [
        "แอร์",
        "เฟอร์นิเจอร์ครบ",
        "ฟรี Wi-Fi",
        "ที่จอดรถ",
        "เครื่องซักผ้า",
        "คีย์การ์ด / รปภ.",
      ],
      images: [
        "/demo/room3.jpg",
        "/demo/room7.jpg",
        "/demo/bedroom1.jpg",
        "/demo/condo1.jpg",
      ],
      status: "active",
      is_available: true,
      expires_at: new Date(now + 4 * day).toISOString(),
      reject_reason: null,
      created_at: new Date(now - 26 * day).toISOString(),
      updated_at: new Date(now - 26 * day).toISOString(),
    },
    {
      id: "pin-kkn-1",
      owner_id: "demo-owner-3",
      title: "กังสดาล พาร์ค หอพักใกล้ ม.ขอนแก่น",
      category: "dorm",
      price: 3200,
      price_unit: "month",
      province: "ขอนแก่น",
      address: "โซนกังสดาล ต.ในเมือง อ.เมืองขอนแก่น",
      lat: 16.4581,
      lng: 102.8289,
      description:
        "หอพักยอดนิยมโซนกังสดาล ของกินเพียบ เดินทางเข้าคณะแพทยศาสตร์และมข.สะดวกมาก มีเครื่องซักผ้าและตู้น้ำหยอดเหรียญใต้ตึก",
      phone: "084-112-3344",
      line_id: "kangsadan_park",
      amenities: [
        "แอร์",
        "เฟอร์นิเจอร์ครบ",
        "ฟรี Wi-Fi",
        "เครื่องซักผ้า",
        "ใกล้มหาลัย / รถไฟฟ้า",
      ],
      images: ["/demo/studio1.jpg", "/demo/room6.jpg", "/demo/bath1.jpg"],
      status: "active",
      is_available: true,
      expires_at: new Date(now + 16 * day).toISOString(),
      reject_reason: null,
      created_at: new Date(now - 14 * day).toISOString(),
      updated_at: new Date(now - 14 * day).toISOString(),
    },
    {
      id: "pin-chon-1",
      owner_id: "demo-owner-3",
      title: "บางแสน บีชไซด์ บ้านเช่าทาวน์โฮม 2 ชั้น",
      category: "house",
      price: 9500,
      price_unit: "month",
      province: "ชลบุรี",
      address: "ถ.ลงหาดบางแสน ใกล้ ม.บูรพา 1.2 กม.",
      lat: 13.2846,
      lng: 100.9242,
      description:
        "ทาวน์โฮม 2 ชั้น 2 ห้องนอน 2 ห้องน้ำ จอดรถยนต์ในบ้านได้ 1 คัน เหมาะแชร์กับเพื่อนหรืออยู่เป็นครอบครัว เลี้ยงสุนัขพันธุ์เล็กได้",
      phone: "082-998-7766",
      line_id: "bangsaen_home",
      amenities: [
        "แอร์",
        "ที่จอดรถ",
        "เลี้ยงสัตว์ได้",
        "ใกล้มหาลัย / รถไฟฟ้า",
      ],
      images: [
        "/demo/house1.jpg",
        "/demo/room8.jpg",
        "/demo/room7.jpg",
        "/demo/bedroom1.jpg",
      ],
      status: "active",
      is_available: true,
      expires_at: new Date(now + 27 * day).toISOString(),
      reject_reason: null,
      created_at: new Date(now - 3 * day).toISOString(),
      updated_at: new Date(now - 3 * day).toISOString(),
    },
    {
      id: "pin-phuket-1",
      owner_id: "demo-owner-3",
      title: "ภูเก็ต ทาวน์ บูทีค รูม (รายวัน/รายเดือน)",
      category: "daily",
      price: 650,
      price_unit: "day",
      province: "ภูเก็ต",
      address: "ย่านเมืองเก่าภูเก็ต ถ.ดีบุก อ.เมืองภูเก็ต",
      lat: 7.8848,
      lng: 98.3895,
      description:
        "ห้องพักสะอาดใจกลางย่านเมืองเก่าภูเก็ต เดินเที่ยวถนนคนเดินหลาดใหญ่ได้สบาย แอร์เย็น น้ำอุ่นแรง มีที่จอดรถด้านหลัง",
      phone: "083-456-7890",
      line_id: "phuket_oldtown_stay",
      amenities: ["แอร์", "เฟอร์นิเจอร์ครบ", "ฟรี Wi-Fi", "ที่จอดรถ"],
      images: ["/demo/room6.jpg", "/demo/room4.jpg", "/demo/bath1.jpg"],
      status: "active",
      is_available: true,
      expires_at: new Date(now + 19 * day).toISOString(),
      reject_reason: null,
      created_at: new Date(now - 11 * day).toISOString(),
      updated_at: new Date(now - 11 * day).toISOString(),
    },
    {
      id: "pin-pending-demo",
      owner_id: "demo-owner-1",
      title: "อารีย์ การ์เด้น สตูดิโอ (ตัวอย่างรอแอดมินตรวจสลิป)",
      category: "apartment",
      price: 6800,
      price_unit: "month",
      province: "กรุงเทพมหานคร",
      address: "ซอยอารีย์ 4 (ฝั่งเหนือ) ใกล้ BTS อารีย์",
      lat: 13.7829,
      lng: 100.5425,
      description:
        "ห้องพักตกแต่งใหม่ย่านอารีย์ เงียบสงบ เดินทางสะดวก มีระเบียงรับลมทุกห้อง (รายการตัวอย่างที่แนบสลิปแล้ว รอ Admin กด Approve เพื่อให้หมุดขึ้นแมป)",
      phone: "081-234-5678",
      line_id: "@aree_garden",
      amenities: [
        "แอร์",
        "เฟอร์นิเจอร์ครบ",
        "ฟรี Wi-Fi",
        "คีย์การ์ด / รปภ.",
        "ใกล้มหาลัย / รถไฟฟ้า",
      ],
      images: ["/demo/room4.jpg", "/demo/bedroom2.jpg", "/demo/bath1.jpg"],
      status: "pending",
      is_available: true,
      expires_at: null,
      reject_reason: null,
      created_at: new Date(now - 3600000).toISOString(),
      updated_at: new Date(now - 3600000).toISOString(),
    },
  ];
}

export function createInitialDemoPayments(): PaymentRecord[] {
  const now = Date.now();
  return [
    {
      id: "pay-pending-1",
      pin_id: "pin-pending-demo",
      owner_id: "demo-owner-1",
      type: "new",
      amount: 99,
      slip_url: makeSampleSlipDataUrl(99, "คุณสมชาย ใจดี"),
      status: "pending",
      reject_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: new Date(now - 3600000).toISOString(),
    },
    {
      id: "pay-approved-1",
      pin_id: "pin-bkk-1",
      owner_id: "demo-owner-1",
      type: "new",
      amount: 99,
      slip_url: makeSampleSlipDataUrl(99, "คุณสมชาย ใจดี"),
      status: "approved",
      reject_reason: null,
      reviewed_by: "demo-admin-1",
      reviewed_at: new Date(now - 6 * 86400000).toISOString(),
      created_at: new Date(now - 6 * 86400000).toISOString(),
    },
  ];
}
