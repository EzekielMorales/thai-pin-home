"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CATEGORY_LABELS,
  PaymentRecord,
  PropertyPin,
  SystemSettings,
  UserProfile,
} from "@/types";
import {
  approvePaymentSlip,
  getAdminDashboardData,
  getCurrentUser,
  isDemoMode,
  isPinCurrentlyLive,
  rejectPaymentSlip,
  setPinModerationStatus,
  subscribeAuthChanges,
  switchDemoRole,
  updateSystemSettings,
} from "@/lib/data-service";
import { generatePromptPayQrDataUrl } from "@/lib/promptpay";
import { INITIAL_DEMO_SETTINGS } from "@/lib/demo-data";
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";

type AdminTab = "slips" | "pins" | "settings";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("slips");

  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [pins, setPins] = useState<PropertyPin[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_DEMO_SETTINGS);

  // Settings form state
  const [monthlyPrice, setMonthlyPrice] = useState("99");
  const [promptpayId, setPromptpayId] = useState("0812345678");
  const [accountName, setAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [customQrUrl, setCustomQrUrl] = useState<string | null>(null);
  const [customQrFile, setCustomQrFile] = useState<File | null>(null);
  const [previewQr, setPreviewQr] = useState<string>("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Zoomed slip preview modal & Reject modal
  const [zoomedSlipUrl, setZoomedSlipUrl] = useState<string | null>(null);
  const [rejectingPayment, setRejectingPayment] = useState<PaymentRecord | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState(
    "ยอดเงินไม่ตรง หรือภาพสลิปไม่ชัดเจน กรุณาแนบสลิปใหม่อีกครั้ง"
  );
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((c) => (c === msg ? null : c));
    }, 3500);
  }, []);

  const loadAll = useCallback(async () => {
    const u = await getCurrentUser();
    setUser(u);
    if (!u || u.role !== "admin") {
      setLoading(false);
      return;
    }
    const data = await getAdminDashboardData();
    setPayments(data.payments);
    setPins(data.pins);
    setSettings(data.settings);
    setMonthlyPrice(String(data.settings.monthly_price));
    setPromptpayId(data.settings.promptpay_id);
    setAccountName(data.settings.account_name);
    setBankName(data.settings.bank_name);
    setCustomQrUrl(data.settings.custom_qr_url);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
    const unsub = subscribeAuthChanges(() => loadAll());
    const onRefresh = () => loadAll();
    window.addEventListener("tph-data-updated", onRefresh);
    return () => {
      unsub();
      window.removeEventListener("tph-data-updated", onRefresh);
    };
  }, [loadAll]);

  useEffect(() => {
    if (customQrFile) {
      const url = URL.createObjectURL(customQrFile);
      setPreviewQr(url);
      return () => URL.revokeObjectURL(url);
    }
    if (customQrUrl) {
      setPreviewQr(customQrUrl);
      return;
    }
    const amt = Number(monthlyPrice) || 0;
    generatePromptPayQrDataUrl(promptpayId || "0812345678", amt)
      .then(setPreviewQr)
      .catch(() => setPreviewQr(""));
  }, [promptpayId, monthlyPrice, customQrUrl, customQrFile]);

  async function handleApprove(pay: PaymentRecord) {
    if (!user) return;
    setProcessingId(pay.id);
    try {
      await approvePaymentSlip(pay.id, user.id);
      showToast(
        `อนุมัติสลิปแล้ว! หมุด "${pay.pin?.title || ""}" แสดงบนแผนที่พร้อมอายุ +30 วัน`
      );
      await loadAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : "อนุมัติไม่สำเร็จ");
    } finally {
      setProcessingId(null);
    }
  }

  async function handleConfirmReject(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !rejectingPayment) return;
    setProcessingId(rejectingPayment.id);
    try {
      await rejectPaymentSlip(rejectingPayment.id, user.id, rejectReason);
      setRejectingPayment(null);
      showToast("ปฏิเสธสลิปและส่งเหตุผลแจ้งเตือน Owner แล้ว");
      await loadAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : "ดำเนินการไม่สำเร็จ");
    } finally {
      setProcessingId(null);
    }
  }

  async function handleToggleSuspend(pin: PropertyPin) {
    const willSuspend = pin.status !== "suspended";
    const msg = willSuspend
      ? `ระงับการแสดงหมุด "${pin.title}" บนแผนที่หรือไม่?`
      : `ปลดระงับให้หมุด "${pin.title}" กลับมาแสดงตามปกติหรือไม่?`;
    if (!confirm(msg)) return;
    await setPinModerationStatus(pin.id, willSuspend);
    showToast(willSuspend ? "ระงับหมุดเรียบร้อยแล้ว" : "ปลดระงับหมุดเรียบร้อยแล้ว");
    await loadAll();
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(monthlyPrice);
    if (isNaN(parsed) || parsed <= 0) {
      alert("กรุณาระบุราคาค่าปักหมุดรายเดือนให้ถูกต้อง");
      return;
    }
    setSavingSettings(true);
    try {
      const updated = await updateSystemSettings(
        {
          monthly_price: parsed,
          promptpay_id: promptpayId.trim(),
          account_name: accountName.trim(),
          bank_name: bankName.trim(),
          custom_qr_url: customQrUrl,
        },
        customQrFile
      );
      setSettings(updated);
      setCustomQrFile(null);
      setCustomQrUrl(updated.custom_qr_url);
      showToast("บันทึกการตั้งค่าราคาและ QR Code เรียบร้อยแล้ว");
    } catch (err) {
      alert(err instanceof Error ? err.message : "บันทึกการตั้งค่าไม่สำเร็จ");
    } finally {
      setSavingSettings(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        กำลังโหลดระบบจัดการหลังบ้าน (Admin)...
      </div>
    );
  }

  // Non-admin guard screen
  if (!user || user.role !== "admin") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl">
          <ShieldAlert className="mx-auto h-12 w-12 text-indigo-600" />
          <h1 className="mt-3 text-lg font-extrabold text-slate-900">
            เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
            หน้านี้ใช้สำหรับตรวจสอบยอดเงิน อนุมัติสลิป และจัดการหมุดทั้งหมดในระบบ
          </p>

          {isDemoMode() ? (
            <button
              type="button"
              onClick={async () => {
                await switchDemoRole("admin");
                await loadAll();
              }}
              className="mt-5 w-full rounded-2xl bg-indigo-600 py-3 text-xs font-bold text-white shadow-md hover:bg-indigo-700"
            >
              สลับเป็นบัญชี Admin ตัวอย่างทันที (Demo Mode)
            </button>
          ) : (
            <div className="mt-4 rounded-xl bg-slate-100 p-3 text-left text-[11px] text-slate-700">
              หากเชื่อมต่อ Supabase แล้ว ให้รันคำสั่งนี้ใน Supabase SQL Editor เพื่อตั้งบัญชีเป็น Admin:
              <code className="mt-1.5 block rounded bg-slate-900 p-2 text-[10px] text-emerald-300">
                {`update public.profiles set role = 'admin' where email = '${
                  user?.email || "your-admin@email.com"
                }';`}
              </code>
            </div>
          )}

          <div className="mt-4 flex justify-center gap-3">
            {!user && (
              <button
                type="button"
                onClick={() => router.push("/auth?next=/admin")}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                ไปหน้าเข้าสู่ระบบ
              </button>
            )}
            <Link
              href="/"
              className="text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              กลับหน้าแผนที่หลัก
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingPayments = payments.filter((p) => p.status === "pending");
  const reviewedPayments = payments.filter((p) => p.status !== "pending");
  const livePinCount = pins.filter(isPinCurrentlyLive).length;

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
                  Thai Pin Home — Admin Dashboard
                </h1>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                  ADMIN
                </span>
              </div>
              <p className="text-xs text-slate-500">
                รอตรวจ {pendingPayments.length} สลิป • หมุดออนไลน์บนแมป{" "}
                {livePinCount} หมุด • ค่าบริการ ฿{settings.monthly_price}/เดือน
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("slips")}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                activeTab === "slips"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Receipt className="h-3.5 w-3.5 text-indigo-600" />
              ตรวจสลิป
              {pendingPayments.length > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                  {pendingPayments.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("pins")}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                activeTab === "pins"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              หมุดทั้งหมด ({pins.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                activeTab === "settings"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Settings className="h-3.5 w-3.5 text-slate-600" />
              ตั้งค่าราคา & QR
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto mt-6 max-w-6xl px-4">
        {toast && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {toast}
          </div>
        )}

        {/* TAB 1: SLIP VERIFICATION QUEUE */}
        {activeTab === "slips" && (
          <div className="space-y-8">
            <section>
              <h2 className="text-base font-extrabold text-slate-900">
                รายการรอตรวจสลิป ({pendingPayments.length})
              </h2>
              <p className="text-xs text-slate-500">
                เมื่อกด Approve หมุดจะแสดงบนแผนที่สาธารณะทันทีและได้รับอายุ +30 วัน
              </p>

              {pendingPayments.length === 0 ? (
                <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-10 text-center">
                  <ShieldCheck className="mx-auto h-10 w-10 text-emerald-500" />
                  <div className="mt-2 text-sm font-bold text-slate-800">
                    ตรวจครบทุกสลิปแล้ว ไม่มีคิวค้าง
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {pendingPayments.map((pay) => (
                    <div
                      key={pay.id}
                      className="grid grid-cols-1 gap-5 rounded-3xl border border-indigo-200 bg-white p-5 shadow-sm md:grid-cols-12"
                    >
                      {/* Slip Thumbnail */}
                      <div className="flex flex-col items-center md:col-span-4">
                        <button
                          type="button"
                          onClick={() => setZoomedSlipUrl(pay.slip_url)}
                          className="group relative h-64 w-48 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={pay.slip_url}
                            alt="สลิปโอนเงิน"
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                          <span className="absolute bottom-2 inset-x-2 rounded-lg bg-slate-900/80 py-1 text-[11px] font-semibold text-white">
                            คลิกเพื่อขยายดูสลิปชัดๆ
                          </span>
                        </button>
                      </div>

                      {/* Pin & Payment Metadata */}
                      <div className="flex flex-col justify-between md:col-span-8">
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold ${
                                pay.type === "new"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : "bg-blue-100 text-blue-800"
                              }`}
                            >
                              {pay.type === "new"
                                ? "ปักหมุดใหม่ (30 วัน)"
                                : "ต่ออายุหมุดรายเดือน (+30 วัน)"}
                            </span>
                            <div className="text-right">
                              <span className="text-xs text-slate-500">
                                ยอดแจ้งโอน:{" "}
                              </span>
                              <span className="text-lg font-extrabold text-emerald-600">
                                ฿{pay.amount.toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <h3 className="mt-3 text-lg font-bold text-slate-900">
                            {pay.pin?.title || "ไม่พบชื่อหมุด"}
                          </h3>

                          {pay.pin && (
                            <div className="mt-1 space-y-1 text-xs text-slate-600">
                              <div>
                                ประเภท: {CATEGORY_LABELS[pay.pin.category]} •
                                ค่าเช่า: ฿{pay.pin.price.toLocaleString()}/
                                {pay.pin.price_unit === "day" ? "วัน" : "เดือน"}
                              </div>
                              <div>
                                ที่ตั้ง: จ.{pay.pin.province}{" "}
                                {pay.pin.address ? `• ${pay.pin.address}` : ""}
                              </div>
                              <div>
                                โทร: <strong>{pay.pin.phone}</strong>{" "}
                                {pay.owner?.email
                                  ? `• บัญชี Owner: ${pay.owner.email}`
                                  : ""}
                              </div>
                              <div className="pt-1">
                                <a
                                  href={`https://www.openstreetmap.org/?mlat=${pay.pin.lat}&mlon=${pay.pin.lng}#map=16/${pay.pin.lat}/${pay.pin.lng}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                                >
                                  ตรวจสอบพิกัดบนแผนที่{" "}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            </div>
                          )}

                          {/* Pin Photos Preview */}
                          {pay.pin && pay.pin.images.length > 0 && (
                            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                              {pay.pin.images.map((img, i) => (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  key={i}
                                  src={img}
                                  alt=""
                                  className="h-14 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                                />
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Approve / Reject Controls */}
                        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                          <button
                            type="button"
                            disabled={processingId === pay.id}
                            onClick={() => handleApprove(pay)}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-extrabold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" />
                            Approve อนุมัติสลิป (ขึ้นแผนที่ +30 วัน)
                          </button>

                          <button
                            type="button"
                            disabled={processingId === pay.id}
                            onClick={() => setRejectingPayment(pay)}
                            className="flex items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            <XCircle className="h-4 w-4" />
                            ไม่อนุมัติ (Reject)
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* History of Reviewed Slips */}
            {reviewedPayments.length > 0 && (
              <section>
                <h3 className="text-sm font-bold text-slate-700">
                  ประวัติการตรวจสลิปล่าสุด ({reviewedPayments.length})
                </h3>
                <div className="mt-2.5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">ที่พัก</th>
                        <th className="px-4 py-2.5">ประเภท</th>
                        <th className="px-4 py-2.5">ยอดเงิน</th>
                        <th className="px-4 py-2.5">สถานะ</th>
                        <th className="px-4 py-2.5">สลิป</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reviewedPayments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            {pay.pin?.title || pay.pin_id}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {pay.type === "new" ? "หมุดใหม่" : "ต่ออายุ"}
                          </td>
                          <td className="px-4 py-2.5 font-bold text-slate-800">
                            ฿{pay.amount.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5">
                            {pay.status === "approved" ? (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                อนุมัติแล้ว
                              </span>
                            ) : (
                              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                                ปฏิเสธ: {pay.reject_reason}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => setZoomedSlipUrl(pay.slip_url)}
                              className="font-semibold text-indigo-600 hover:underline"
                            >
                              ดูสลิป
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: ALL PINS MODERATION */}
        {activeTab === "pins" && (
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">
              จัดการและตรวจสอบหมุดทั้งหมดในระบบ ({pins.length})
            </h2>
            {pins.map((pin) => {
              const live = isPinCurrentlyLive(pin);
              return (
                <div
                  key={pin.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    {pin.images[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={pin.images[0]}
                        alt=""
                        className="h-14 w-20 rounded-xl object-cover"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {pin.title}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            live
                              ? "bg-emerald-100 text-emerald-800"
                              : pin.status === "suspended"
                              ? "bg-rose-600 text-white"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {live ? "แสดงบนแมป" : pin.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        จ.{pin.province} • โทร {pin.phone} • ฿
                        {pin.price.toLocaleString()}/
                        {pin.price_unit === "day" ? "วัน" : "เดือน"}
                      </div>
                      {pin.expires_at && (
                        <div className="text-[11px] text-slate-400">
                          หมดอายุ:{" "}
                          {new Date(pin.expires_at).toLocaleDateString("th-TH")}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleSuspend(pin)}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      pin.status === "suspended"
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    }`}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {pin.status === "suspended" ? "ปลดระงับหมุด" : "ระงับหมุดนี้"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: PAYMENT & QR SETTINGS */}
        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="grid grid-cols-1 gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-12"
          >
            <div className="space-y-4 md:col-span-7">
              <h2 className="text-base font-extrabold text-slate-900">
                ตั้งค่าราคาค่าปักหมุดรายเดือน & บัญชีรับเงิน
              </h2>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ราคาค่าปักหมุดต่อเดือน (บาท / 30 วัน) — ราคาเดียวเท่ากันทุกหมุด
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="0.01"
                  value={monthlyPrice}
                  onChange={(e) => setMonthlyPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-bold text-emerald-700 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  เบอร์พร้อมเพย์ (10 หลัก) หรือ เลขประจำตัวผู้เสียภาษี/บัตรประชาชน (13 หลัก)
                </label>
                <input
                  type="text"
                  required
                  value={promptpayId}
                  onChange={(e) => setPromptpayId(e.target.value)}
                  placeholder="เช่น 0812345678"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  ระบบจะสร้าง QR พร้อมเพย์มาตรฐานที่ฝังยอดเงินอัตโนมัติจากรหัสนี้
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    ชื่อบัญชีผู้รับเงิน
                  </label>
                  <input
                    type="text"
                    required
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    ธนาคาร / ประเภทบัญชี
                  </label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-800">
                      อัปโหลดรูปภาพ QR ของธนาคารเอง (ทางเลือกเสริม)
                    </div>
                    <p className="text-[11px] text-slate-500">
                      หากไม่อัปโหลด ระบบจะใช้ PromptPay QR อัตโนมัติพร้อมยอดเงินให้
                    </p>
                  </div>
                  {(customQrUrl || customQrFile) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomQrFile(null);
                        setCustomQrUrl(null);
                      }}
                      className="rounded-lg bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                    >
                      สลับกลับไปใช้ QR อัตโนมัติ
                    </button>
                  )}
                </div>

                <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <UploadCloud className="h-4 w-4 text-indigo-600" />
                  เลือกรูป QR Code เอง
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      setCustomQrFile(e.target.files?.[0] || null)
                    }
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-2xl bg-indigo-600 px-6 py-3 text-xs font-extrabold text-white shadow-md hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingSettings ? "กำลังบันทึก..." : "บันทึกการตั้งค่าระบบ"}
              </button>
            </div>

            {/* Live QR Preview */}
            <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-slate-50 p-6 text-center md:col-span-5">
              <span className="text-xs font-bold text-slate-500">
                ตัวอย่าง QR ที่ Owner จะเห็นตอนจ่ายเงิน
              </span>
              <div className="my-4 flex h-52 w-52 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                {previewQr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewQr}
                    alt="QR Preview"
                    className="h-full w-full object-contain"
                  />
                ) : null}
              </div>
              <div className="text-sm font-bold text-slate-900">
                {accountName}
              </div>
              <div className="text-xs text-slate-500">
                ยอดเรียกเก็บ: ฿{(Number(monthlyPrice) || 0).toFixed(2)} / 30 วัน
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Slip Lightbox Modal */}
      {zoomedSlipUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4"
          onClick={() => setZoomedSlipUrl(null)}
        >
          <div className="relative max-h-[90vh] max-w-lg overflow-hidden rounded-3xl bg-white p-2 shadow-2xl">
            <button
              type="button"
              onClick={() => setZoomedSlipUrl(null)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/80 text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomedSlipUrl}
              alt="สลิปขยาย"
              className="max-h-[85vh] w-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingPayment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setRejectingPayment(null)}
        >
          <form
            onSubmit={handleConfirmReject}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              ระบุเหตุผลที่ไม่อนุมัติสลิป
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Owner จะเห็นข้อความนี้และสามารถแนบสลิปใบใหม่ส่งตรวจซ้ำได้โดยไม่ต้องกรอกข้อมูลหอพักใหม่
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="mt-3 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-rose-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingPayment(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                ยืนยันไม่อนุมัติสลิป
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
