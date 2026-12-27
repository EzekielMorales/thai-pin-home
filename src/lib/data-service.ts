import {
  PaymentRecord,
  PropertyCategory,
  PropertyPin,
  SystemSettings,
  UserProfile,
} from "@/types";
import {
  createInitialDemoPayments,
  createInitialDemoPins,
  DEMO_ADMIN_PROFILE,
  DEMO_OWNER_PROFILE,
  INITIAL_DEMO_SETTINGS,
} from "./demo-data";
import { compressImageFile } from "./image-utils";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// ============================================================================
// IndexedDB Storage Helper for Local Demo Mode (Supports 10+ high-res photos!)
// ============================================================================
const DB_NAME = "thai_pin_home_demo_db_v2";
const STORE_NAME = "kv";

interface DemoStoreState {
  users: UserProfile[];
  currentUserId: string | null;
  settings: SystemSettings;
  pins: PropertyPin[];
  payments: PaymentRecord[];
}

function openDemoIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  if (typeof window === "undefined") return undefined;
  const db = await openDemoIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet<T>(key: string, val: T): Promise<void> {
  if (typeof window === "undefined") return;
  const db = await openDemoIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(val, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

const authListeners = new Set<(user: UserProfile | null) => void>();

function notifyAuthListeners(user: UserProfile | null) {
  authListeners.forEach((cb) => cb(user));
}

async function getDemoState(): Promise<DemoStoreState> {
  const existing = await idbGet<DemoStoreState>("state");
  if (existing) return existing;

  const initial: DemoStoreState = {
    users: [DEMO_OWNER_PROFILE, DEMO_ADMIN_PROFILE],
    currentUserId: null, // Starts as Guest!
    settings: INITIAL_DEMO_SETTINGS,
    pins: createInitialDemoPins(),
    payments: createInitialDemoPayments(),
  };
  await idbSet("state", initial);
  return initial;
}

async function saveDemoState(state: DemoStoreState): Promise<void> {
  await idbSet("state", state);
}

// ============================================================================
// Public Unified API (Seamless Supabase + Local Demo Fallback)
// ============================================================================

export function isDemoMode(): boolean {
  return !isSupabaseConfigured;
}

export async function resetDemoData(): Promise<void> {
  const fresh: DemoStoreState = {
    users: [DEMO_OWNER_PROFILE, DEMO_ADMIN_PROFILE],
    currentUserId: null,
    settings: INITIAL_DEMO_SETTINGS,
    pins: createInitialDemoPins(),
    payments: createInitialDemoPayments(),
  };
  await saveDemoState(fresh);
  notifyAuthListeners(null);
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    if (!state.currentUserId) return null;
    return state.users.find((u) => u.id === state.currentUserId) || null;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .maybeSingle();

  if (profile) return profile as UserProfile;

  return {
    id: session.user.id,
    email: session.user.email || "",
    full_name:
      session.user.user_metadata?.full_name ||
      session.user.email?.split("@")[0] ||
      "ผู้ใช้งาน",
    phone: "",
    role: "owner",
    created_at: new Date().toISOString(),
  };
}

export function subscribeAuthChanges(
  callback: (user: UserProfile | null) => void
): () => void {
  authListeners.add(callback);
  const supabase = getSupabaseClient();
  let unsubSupabase: (() => void) | null = null;

  if (supabase) {
    const { data } = supabase.auth.onAuthStateChange(async () => {
      const user = await getCurrentUser();
      callback(user);
    });
    unsubSupabase = () => data.subscription.unsubscribe();
  }

  return () => {
    authListeners.delete(callback);
    if (unsubSupabase) unsubSupabase();
  };
}

export async function switchDemoRole(
  role: "guest" | "owner" | "admin"
): Promise<UserProfile | null> {
  const state = await getDemoState();
  if (role === "guest") {
    state.currentUserId = null;
    await saveDemoState(state);
    notifyAuthListeners(null);
    return null;
  }
  const target =
    role === "admin"
      ? state.users.find((u) => u.role === "admin") || DEMO_ADMIN_PROFILE
      : state.users.find((u) => u.id === DEMO_OWNER_PROFILE.id) ||
        DEMO_OWNER_PROFILE;

  if (!state.users.some((u) => u.id === target.id)) {
    state.users.push(target);
  }
  state.currentUserId = target.id;
  await saveDemoState(state);
  notifyAuthListeners(target);
  return target;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<UserProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    const cleanEmail = email.trim().toLowerCase();
    let user = state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      user = {
        id: `demo-user-${Date.now()}`,
        email: cleanEmail,
        full_name: cleanEmail.split("@")[0],
        phone: "",
        role: cleanEmail.includes("admin") ? "admin" : "owner",
        created_at: new Date().toISOString(),
      };
      state.users.push(user);
    }
    state.currentUserId = user.id;
    await saveDemoState(state);
    notifyAuthListeners(user);
    return user;
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    if (error.message.toLowerCase().includes("email not confirmed")) {
      throw new Error("ยังไม่ได้ยืนยันอีเมล กรุณากดลิงก์ยืนยันในอีเมลของคุณก่อนเข้าสู่ระบบ");
    }
    throw new Error(error.message);
  }
  const profile = await getCurrentUser();
  if (!profile) throw new Error("ไม่พบข้อมูลบัญชีผู้ใช้");
  notifyAuthListeners(profile);
  return profile;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string,
  phone: string
): Promise<UserProfile> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    const cleanEmail = email.trim().toLowerCase();
    const existing = state.users.find(
      (u) => u.email.toLowerCase() === cleanEmail
    );
    if (existing) {
      throw new Error("อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ");
    }
    const newUser: UserProfile = {
      id: `demo-user-${Date.now()}`,
      email: cleanEmail,
      full_name: fullName.trim() || cleanEmail.split("@")[0],
      phone: phone.trim(),
      role: cleanEmail.includes("admin") ? "admin" : "owner",
      created_at: new Date().toISOString(),
    };
    state.users.push(newUser);
    state.currentUserId = newUser.id;
    await saveDemoState(state);
    notifyAuthListeners(newUser);
    return newUser;
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error("ไม่สามารถสร้างบัญชีได้");

  if (phone.trim()) {
    await supabase
      .from("profiles")
      .update({ phone: phone.trim(), full_name: fullName.trim() })
      .eq("id", data.user.id);
  }

  const profile = await getCurrentUser();
  const resolved =
    profile ||
    ({
      id: data.user.id,
      email: email.trim(),
      full_name: fullName.trim(),
      phone: phone.trim(),
      role: "owner",
      created_at: new Date().toISOString(),
    } as UserProfile);
  notifyAuthListeners(resolved);
  return resolved;
}

export async function signInWithGoogle(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    await switchDemoRole("owner");
    return;
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/owner/new`,
    },
  });
  if (error) throw new Error(error.message);
}

export async function signOut(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    await switchDemoRole("guest");
    return;
  }
  await supabase.auth.signOut();
  notifyAuthListeners(null);
}

// ============================================================================
// Upload Helper (Supabase Storage vs Compressed DataURL in Demo Mode)
// ============================================================================
async function uploadImageAsset(
  bucket: "pin-images" | "payment-slips" | "system-assets",
  folder: string,
  file: File
): Promise<string> {
  const { blob, dataUrl } = await compressImageFile(file, 1200, 0.82);
  const supabase = getSupabaseClient();
  if (!supabase) {
    return dataUrl;
  }

  const filePath = `${folder}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.jpg`;

  const { error } = await supabase.storage.from(bucket).upload(filePath, blob, {
    contentType: "image/jpeg",
    upsert: false,
  });
  if (error) throw new Error(`อัปโหลดไฟล์ไม่สำเร็จ: ${error.message}`);

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

// ============================================================================
// System Settings
// ============================================================================
export async function getSystemSettings(): Promise<SystemSettings> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    return state.settings;
  }

  const { data, error } = await supabase
    .from("system_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) return INITIAL_DEMO_SETTINGS;
  return {
    ...data,
    monthly_price: Number(data.monthly_price),
  } as SystemSettings;
}

export async function updateSystemSettings(
  patch: Partial<SystemSettings>,
  customQrFile?: File | null
): Promise<SystemSettings> {
  let customQrUrl = patch.custom_qr_url;
  if (customQrFile) {
    customQrUrl = await uploadImageAsset(
      "system-assets",
      "qr",
      customQrFile
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    state.settings = {
      ...state.settings,
      ...patch,
      ...(customQrUrl !== undefined ? { custom_qr_url: customQrUrl } : {}),
    };
    await saveDemoState(state);
    return state.settings;
  }

  const payload = {
    ...patch,
    ...(customQrUrl !== undefined ? { custom_qr_url: customQrUrl } : {}),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("system_settings")
    .update(payload)
    .eq("id", 1)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return {
    ...data,
    monthly_price: Number(data.monthly_price),
  } as SystemSettings;
}

// ============================================================================
// Public Active Pins (User Map)
// ============================================================================
export function isPinCurrentlyLive(pin: PropertyPin): boolean {
  if (pin.status !== "active") return false;
  if (!pin.is_available) return false;
  if (!pin.expires_at) return false;
  return new Date(pin.expires_at).getTime() > Date.now();
}

export async function getActivePublicPins(): Promise<PropertyPin[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    return state.pins
      .filter(isPinCurrentlyLive)
      .map((p) => ({ ...p, price: Number(p.price) }));
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("pins")
    .select("*")
    .eq("status", "active")
    .eq("is_available", true)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []).map((p) => ({
    ...(p as PropertyPin),
    price: Number(p.price),
  }));
}

// ============================================================================
// Owner Pin Creation, Editing & Renewal
// ============================================================================
export interface CreatePinInput {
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
}

export async function createPinWithSlip(
  owner: UserProfile,
  input: CreatePinInput,
  imageFiles: File[],
  slipFile: File
): Promise<PropertyPin> {
  if (imageFiles.length === 0) {
    throw new Error("กรุณาอัปโหลดรูปที่พักอย่างน้อย 1 รูป");
  }
  if (imageFiles.length > 10) {
    throw new Error("อัปโหลดรูปที่พักได้ไม่เกิน 10 รูป");
  }

  const settings = await getSystemSettings();
  const uploadedImages: string[] = [];
  for (const img of imageFiles) {
    const url = await uploadImageAsset("pin-images", owner.id, img);
    uploadedImages.push(url);
  }
  const slipUrl = await uploadImageAsset("payment-slips", owner.id, slipFile);

  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    const nowIso = new Date().toISOString();
    const newPin: PropertyPin = {
      id: `pin-${Date.now()}`,
      owner_id: owner.id,
      ...input,
      images: uploadedImages,
      status: "pending",
      is_available: true,
      expires_at: null,
      reject_reason: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    const newPayment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      pin_id: newPin.id,
      owner_id: owner.id,
      type: "new",
      amount: settings.monthly_price,
      slip_url: slipUrl,
      status: "pending",
      reject_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: nowIso,
    };
    state.pins.unshift(newPin);
    state.payments.unshift(newPayment);
    await saveDemoState(state);
    return newPin;
  }

  const { data: pinData, error: pinErr } = await supabase
    .from("pins")
    .insert({
      owner_id: owner.id,
      ...input,
      images: uploadedImages,
      status: "pending",
      is_available: true,
    })
    .select("*")
    .single();

  if (pinErr || !pinData) {
    throw new Error(pinErr?.message || "ไม่สามารถบันทึกข้อมูลหมุดได้");
  }

  const { error: payErr } = await supabase.from("payments").insert({
    pin_id: pinData.id,
    owner_id: owner.id,
    type: "new",
    amount: settings.monthly_price,
    slip_url: slipUrl,
    status: "pending",
  });

  if (payErr) throw new Error(payErr.message);

  return {
    ...(pinData as PropertyPin),
    price: Number(pinData.price),
  };
}

export async function getOwnerPinsAndPayments(ownerId: string): Promise<{
  pins: PropertyPin[];
  payments: PaymentRecord[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    return {
      pins: state.pins
        .filter((p) => p.owner_id === ownerId)
        .map((p) => ({ ...p, price: Number(p.price) })),
      payments: state.payments
        .filter((pay) => pay.owner_id === ownerId)
        .map((pay) => ({ ...pay, amount: Number(pay.amount) })),
    };
  }

  const [pinsRes, payRes] = await Promise.all([
    supabase
      .from("pins")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false }),
  ]);

  if (pinsRes.error) throw new Error(pinsRes.error.message);
  if (payRes.error) throw new Error(payRes.error.message);

  return {
    pins: (pinsRes.data || []).map((p) => ({
      ...(p as PropertyPin),
      price: Number(p.price),
    })),
    payments: (payRes.data || []).map((pay) => ({
      ...(pay as PaymentRecord),
      amount: Number(pay.amount),
    })),
  };
}

export async function updateOwnerPin(
  ownerId: string,
  pinId: string,
  patch: Partial<CreatePinInput> & { is_available?: boolean },
  keptImageUrls: string[],
  newImageFiles: File[] = []
): Promise<PropertyPin> {
  if (keptImageUrls.length + newImageFiles.length === 0) {
    throw new Error("ต้องมีรูปที่พักอย่างน้อย 1 รูป");
  }
  if (keptImageUrls.length + newImageFiles.length > 10) {
    throw new Error("รูปที่พักรวมกันต้องไม่เกิน 10 รูป");
  }

  const newlyUploaded: string[] = [];
  for (const file of newImageFiles) {
    const url = await uploadImageAsset("pin-images", ownerId, file);
    newlyUploaded.push(url);
  }
  const finalImages = [...keptImageUrls, ...newlyUploaded];
  const nowIso = new Date().toISOString();

  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    const idx = state.pins.findIndex((p) => p.id === pinId);
    if (idx === -1) throw new Error("ไม่พบข้อมูลหมุด");
    state.pins[idx] = {
      ...state.pins[idx],
      ...patch,
      images: finalImages,
      updated_at: nowIso,
    };
    await saveDemoState(state);
    return state.pins[idx];
  }

  const { data, error } = await supabase
    .from("pins")
    .update({
      ...patch,
      images: finalImages,
      updated_at: nowIso,
    })
    .eq("id", pinId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return { ...(data as PropertyPin), price: Number(data.price) };
}

export async function submitPinSlip(
  owner: UserProfile,
  pin: PropertyPin,
  slipFile: File
): Promise<PaymentRecord> {
  const settings = await getSystemSettings();
  const slipUrl = await uploadImageAsset("payment-slips", owner.id, slipFile);
  const paymentType = pin.expires_at ? "renewal" : "new";
  const stillLive =
    pin.status === "active" &&
    pin.expires_at !== null &&
    new Date(pin.expires_at).getTime() > Date.now();

  const nowIso = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = await getDemoState();
    const pinIdx = state.pins.findIndex((p) => p.id === pin.id);
    if (pinIdx !== -1) {
      // Keep currently live pins visible during early renewal review!
      if (!stillLive && state.pins[pinIdx].status !== "suspended") {
        state.pins[pinIdx].status = "pending";
      }
      state.pins[pinIdx].reject_reason = null;
      state.pins[pinIdx].updated_at = nowIso;
    }

    const record: PaymentRecord = {
      id: `pay-${Date.now()}`,
      pin_id: pin.id,
      owner_id: owner.id,
      type: paymentType,
      amount: settings.monthly_price,
      slip_url: slipUrl,
      status: "pending",
      reject_reason: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: nowIso,
    };
    state.payments.unshift(record);
    await saveDemoState(state);
    return record;
  }

  const { data: payData, error: payErr } = await supabase
    .from("payments")
    .insert({
      pin_id: pin.id,
      owner_id: owner.id,
      type: paymentType,
      amount: settings.monthly_price,
      slip_url: slipUrl,
      status: "pending",
    })
    .select("*")
    .single();

  if (payErr) throw new Error(payErr.message);

  if (!stillLive && pin.status !== "suspended") {
    await supabase
      .from("pins")
      .update({
        status: "pending",
        reject_reason: null,
        updated_at: nowIso,
      })
      .eq("id", pin.id);
  } else {
    await supabase
      .from("pins")
      .update({
        reject_reason: null,
        updated_at: nowIso,
      })
      .eq("id", pin.id);
  }

  return {
    ...(payData as PaymentRecord),
    amount: Number(payData.amount),
  };
}

export async function deleteOwnerPin(pinId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    state.pins = state.pins.filter((p) => p.id !== pinId);
    state.payments = state.payments.filter((pay) => pay.pin_id !== pinId);
    await saveDemoState(state);
    return;
  }

  const { error } = await supabase.from("pins").delete().eq("id", pinId);
  if (error) throw new Error(error.message);
}

// ============================================================================
// Admin Dashboard: Payment Slip Review & Pin Moderation
// ============================================================================
export async function getAdminDashboardData(): Promise<{
  payments: PaymentRecord[];
  pins: PropertyPin[];
  settings: SystemSettings;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const state = await getDemoState();
    const enrichedPayments = state.payments.map((pay) => ({
      ...pay,
      amount: Number(pay.amount),
      pin: state.pins.find((p) => p.id === pay.pin_id),
      owner: state.users.find((u) => u.id === pay.owner_id),
    }));
    return {
      payments: enrichedPayments,
      pins: state.pins.map((p) => ({ ...p, price: Number(p.price) })),
      settings: state.settings,
    };
  }

  const [payRes, pinsRes, profilesRes, settings] = await Promise.all([
    supabase
      .from("payments")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("pins")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("*"),
    getSystemSettings(),
  ]);

  if (payRes.error) throw new Error(payRes.error.message);
  if (pinsRes.error) throw new Error(pinsRes.error.message);

  const pins = (pinsRes.data || []).map((p) => ({
    ...(p as PropertyPin),
    price: Number(p.price),
  }));
  const profiles = (profilesRes.data || []) as UserProfile[];

  const payments = (payRes.data || []).map((pay) => ({
    ...(pay as PaymentRecord),
    amount: Number(pay.amount),
    pin: pins.find((p) => p.id === pay.pin_id),
    owner: profiles.find((u) => u.id === pay.owner_id),
  }));

  return { payments, pins, settings };
}

export async function approvePaymentSlip(
  paymentId: string,
  adminId: string
): Promise<void> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = await getDemoState();
    const payIdx = state.payments.findIndex((p) => p.id === paymentId);
    if (payIdx === -1) throw new Error("ไม่พบรายการสลิป");
    const payment = state.payments[payIdx];
    const pinIdx = state.pins.findIndex((p) => p.id === payment.pin_id);
    if (pinIdx === -1) throw new Error("ไม่พบหมุดที่เกี่ยวข้อง");

    const currentExp = state.pins[pinIdx].expires_at
      ? new Date(state.pins[pinIdx].expires_at!).getTime()
      : 0;
    const baseTime = currentExp > now ? currentExp : now;
    const newExpiresIso = new Date(baseTime + THIRTY_DAYS_MS).toISOString();

    state.payments[payIdx] = {
      ...payment,
      status: "approved",
      reject_reason: null,
      reviewed_by: adminId,
      reviewed_at: nowIso,
    };

    state.pins[pinIdx] = {
      ...state.pins[pinIdx],
      status: "active",
      expires_at: newExpiresIso,
      reject_reason: null,
      updated_at: nowIso,
    };

    await saveDemoState(state);
    return;
  }

  const { data: payment, error: pErr } = await supabase
    .from("payments")
    .select("*")
    .eq("id", paymentId)
    .single();
  if (pErr || !payment) throw new Error("ไม่พบรายการสลิป");

  const { data: pin, error: pinErr } = await supabase
    .from("pins")
    .select("*")
    .eq("id", payment.pin_id)
    .single();
  if (pinErr || !pin) throw new Error("ไม่พบหมุดที่เกี่ยวข้อง");

  const currentExp = pin.expires_at ? new Date(pin.expires_at).getTime() : 0;
  const baseTime = currentExp > now ? currentExp : now;
  const newExpiresIso = new Date(baseTime + THIRTY_DAYS_MS).toISOString();

  const { error: uPayErr } = await supabase
    .from("payments")
    .update({
      status: "approved",
      reject_reason: null,
      reviewed_by: adminId,
      reviewed_at: nowIso,
    })
    .eq("id", paymentId);
  if (uPayErr) throw new Error(uPayErr.message);

  const { error: uPinErr } = await supabase
    .from("pins")
    .update({
      status: "active",
      expires_at: newExpiresIso,
      reject_reason: null,
      updated_at: nowIso,
    })
    .eq("id", pin.id);
  if (uPinErr) throw new Error(uPinErr.message);
}

export async function rejectPaymentSlip(
  paymentId: string,
  adminId: string,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim() || "ยอดเงินหรือหลักฐานสลิปไม่ถูกต้อง";
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = await getDemoState();
    const payIdx = state.payments.findIndex((p) => p.id === paymentId);
    if (payIdx === -1) throw new Error("ไม่พบรายการสลิป");
    const payment = state.payments[payIdx];
    const pinIdx = state.pins.findIndex((p) => p.id === payment.pin_id);

    state.payments[payIdx] = {
      ...payment,
      status: "rejected",
      reject_reason: cleanReason,
      reviewed_by: adminId,
      reviewed_at: nowIso,
    };

    if (pinIdx !== -1) {
      const pin = state.pins[pinIdx];
      const stillLive =
        pin.status === "active" &&
        pin.expires_at !== null &&
        new Date(pin.expires_at).getTime() > now;

      state.pins[pinIdx] = {
        ...pin,
        status: stillLive ? "active" : "rejected",
        reject_reason: cleanReason,
        updated_at: nowIso,
      };
    }

    await saveDemoState(state);
    return;
  }

  const { data: payment, error: pErr } = await supabase
    .from("payments")
    .select("*")
    .eq("id", paymentId)
    .single();
  if (pErr || !payment) throw new Error("ไม่พบรายการสลิป");

  const { data: pin } = await supabase
    .from("pins")
    .select("*")
    .eq("id", payment.pin_id)
    .maybeSingle();

  const { error: uPayErr } = await supabase
    .from("payments")
    .update({
      status: "rejected",
      reject_reason: cleanReason,
      reviewed_by: adminId,
      reviewed_at: nowIso,
    })
    .eq("id", paymentId);
  if (uPayErr) throw new Error(uPayErr.message);

  if (pin) {
    const stillLive =
      pin.status === "active" &&
      pin.expires_at !== null &&
      new Date(pin.expires_at).getTime() > now;

    await supabase
      .from("pins")
      .update({
        status: stillLive ? "active" : "rejected",
        reject_reason: cleanReason,
        updated_at: nowIso,
      })
      .eq("id", pin.id);
  }
}

export async function setPinModerationStatus(
  pinId: string,
  suspend: boolean,
  reason?: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  const supabase = getSupabaseClient();

  if (!supabase) {
    const state = await getDemoState();
    const idx = state.pins.findIndex((p) => p.id === pinId);
    if (idx === -1) return;
    state.pins[idx] = {
      ...state.pins[idx],
      status: suspend ? "suspended" : "active",
      reject_reason: suspend
        ? reason?.trim() || "ถูกระงับโดยผู้ดูแลระบบ"
        : null,
      updated_at: nowIso,
    };
    await saveDemoState(state);
    return;
  }

  const { error } = await supabase
    .from("pins")
    .update({
      status: suspend ? "suspended" : "active",
      reject_reason: suspend
        ? reason?.trim() || "ถูกระงับโดยผู้ดูแลระบบ"
        : null,
      updated_at: nowIso,
    })
    .eq("id", pinId);
  if (error) throw new Error(error.message);
}
