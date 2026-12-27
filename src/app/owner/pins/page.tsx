"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AMENITY_OPTIONS,
  CATEGORY_LABELS,
  PaymentRecord,
  PropertyCategory,
  PropertyPin,
  SystemSettings,
  UserProfile,
} from "@/types";
import {
  deleteOwnerPin,
  getCurrentUser,
  getOwnerPinsAndPayments,
  getSystemSettings,
  isPinCurrentlyLive,
  submitPinSlip,
  subscribeAuthChanges,
  updateOwnerPin,
} from "@/lib/data-service";
import { findNearestProvince, THAI_PROVINCES } from "@/lib/geo";
import { INITIAL_DEMO_SETTINGS } from "@/lib/demo-data";
import PaymentQrBox from "@/components/PaymentQrBox";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

const LocationPickerMap = dynamic(
  () => import("@/components/LocationPickerMap"),
  { ssr: false }
);

function formatRemainingDays(expiresAt: string | null): {
  days: number;
  expired: boolean;
  label: string;
} {
  if (!expiresAt) {
    return { days: 0, expired: false, label: "ยังไม่เริ่มนับวัน (รออนุมัติ)" };
  }
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) {
    return { days: 0, expired: true, label: "หมดอายุแล้ว (ซ่อนจากแผนที่)" };
  }
  const days = Math.ceil(diffMs / 86400000);
  return {
    days,
    expired: false,
    label: `เหลือ ${days} วัน (ถึง ${new Date(expiresAt).toLocaleDateString(
      "th-TH"
    )})`,
  };
}

export default function OwnerPinsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [pins, setPins] = useState<PropertyPin[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_DEMO_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Renew / Re-upload Slip Modal
  const [renewPin, setRenewPin] = useState<PropertyPin | null>(null);
  const [renewSlip, setRenewSlip] = useState<File | null>(null);
  const [submittingSlip, setSubmittingSlip] = useState(false);

  // Edit Pin Modal
  const [editingPin, setEditingPin] = useState<PropertyPin | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<PropertyCategory>("dorm");
  const [editPrice, setEditPrice] = useState("");
  const [editPriceUnit, setEditPriceUnit] = useState<"month" | "day">("month");
  const [editProvince, setEditProvince] = useState("กรุงเทพมหานคร");
  const [editAddress, setEditAddress] = useState("");
  const [editLat, setEditLat] = useState(13.7563);
  const [editLng, setEditLng] = useState(100.5018);
  const [editPhone, setEditPhone] = useState("");
  const [editLineId, setEditLineId] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editAmenities, setEditAmenities] = useState<string[]>([]);
  const [keptImages, setKeptImages] = useState<string[]>([]);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadOwnerData = useCallback(async () => {
    const [u, s] = await Promise.all([getCurrentUser(), getSystemSettings()]);
    setSettings(s);
    if (!u) {
      router.replace("/auth?next=/owner/pins");
      return;
    }
    setUser(u);
    const data = await getOwnerPinsAndPayments(u.id);
    setPins(data.pins);
    setPayments(data.payments);
    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadOwnerData();
    const unsub = subscribeAuthChanges((u) => {
      if (!u) router.replace("/auth?next=/owner/pins");
      else loadOwnerData();
    });
    const onRefresh = () => loadOwnerData();
    window.addEventListener("tph-data-updated", onRefresh);
    return () => {
      unsub();
      window.removeEventListener("tph-data-updated", onRefresh);
    };
  }, [loadOwnerData, router]);

  useEffect(() => {
    const urls = newImageFiles.map((f) => URL.createObjectURL(f));
    setNewImagePreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [newImageFiles]);

  function notify(msg: string) {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((c) => (c === msg ? null : c));
    }, 4000);
  }

  async function handleToggleAvailability(pin: PropertyPin) {
    if (!user) return;
    await updateOwnerPin(
      user.id,
      pin.id,
      { is_available: !pin.is_available },
      pin.images,
      []
    );
    notify(
      !pin.is_available
        ? `เปิดแสดงหมุด "${pin.title}" เป็นห้องว่างแล้ว`
        : `ตั้งค่า "${pin.title}" เป็นห้องเต็มชั่วคราว (ซ่อนจากแผนที่) แล้ว`
    );
    await loadOwnerData();
  }

  async function handleDelete(pin: PropertyPin) {
    if (!confirm(`ยืนยันการลบหมุด "${pin.title}" ถาวรหรือไม่?`)) return;
    await deleteOwnerPin(pin.id);
    notify("ลบหมุดเรียบร้อยแล้ว");
    await loadOwnerData();
  }

  function openEditModal(pin: PropertyPin) {
    setEditingPin(pin);
    setEditTitle(pin.title);
    setEditCategory(pin.category);
    setEditPrice(String(pin.price));
    setEditPriceUnit(pin.price_unit);
    setEditProvince(pin.province);
    setEditAddress(pin.address);
    setEditLat(pin.lat);
    setEditLng(pin.lng);
    setEditPhone(pin.phone);
    setEditLineId(pin.line_id || "");
    setEditDescription(pin.description);
    setEditAmenities(pin.amenities);
    setKeptImages(pin.images);
    setNewImageFiles([]);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !editingPin) return;
    if (keptImages.length + newImageFiles.length === 0) {
      alert("ต้องมีรูปที่พักอย่างน้อย 1 รูปครับ");
      return;
    }
    setSavingEdit(true);
    try {
      await updateOwnerPin(
        user.id,
        editingPin.id,
        {
          title: editTitle.trim(),
          category: editCategory,
          price: Number(editPrice),
          price_unit: editPriceUnit,
          province: editProvince,
          address: editAddress.trim(),
          lat: editLat,
          lng: editLng,
          phone: editPhone.trim(),
          line_id: editLineId.trim(),
          description: editDescription.trim(),
          amenities: editAmenities,
        },
        keptImages,
        newImageFiles
      );
      setEditingPin(null);
      notify("บันทึกการแก้ไขข้อมูลที่พักเรียบร้อยแล้ว (อัปเดตทันที)");
      await loadOwnerData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "แก้ไขข้อมูลไม่สำเร็จ");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSubmitRenewal(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !renewPin || !renewSlip) {
      alert("กรุณาแนบรูปสลิปโอนเงินก่อนกดส่งครับ");
      return;
    }
    setSubmittingSlip(true);
    try {
      await submitPinSlip(user, renewPin, renewSlip);
      setRenewPin(null);
      setRenewSlip(null);
      notify("ส่งสลิปให้ Admin ตรวจสอบเรียบร้อยแล้ว!");
      await loadOwnerData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "ส่งสลิปไม่สำเร็จ");
    } finally {
      setSubmittingSlip(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        กำลังโหลดรายการหมุดของคุณ...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
                จัดการหมุดที่พักของฉัน & ต่ออายุรายเดือน
              </h1>
              <p className="text-xs text-slate-500">
                {user?.full_name} ({user?.email})
              </p>
            </div>
          </div>

          <Link
            href="/owner/new"
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            ปักหมุดเพิ่ม
          </Link>
        </div>
      </header>

      <div className="mx-auto mt-6 max-w-5xl px-4">
        {feedback && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            {feedback}
          </div>
        )}

        {pins.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <MapPin className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-3 text-base font-bold text-slate-900">
              คุณยังไม่มีหมุดที่พักในระบบ
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              เริ่มปักหมุดหอพักหรือบ้านเช่าของคุณเพื่อให้คนค้นหาเจอได้ทั่วประเทศ
            </p>
            <Link
              href="/owner/new"
              className="mt-5 inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              ปักหมุดที่พักแรกของคุณ
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {pins.map((pin) => {
              const expInfo = formatRemainingDays(pin.expires_at);
              const live = isPinCurrentlyLive(pin);
              const hasPendingPayment = payments.some(
                (pay) => pay.pin_id === pin.id && pay.status === "pending"
              );

              return (
                <div
                  key={pin.id}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    {/* Cover Image */}
                    <div className="h-40 w-full shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:h-36 sm:w-48">
                      {pin.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pin.images[0]}
                          alt={pin.title}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>

                    {/* Details */}
                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Live Status Badge */}
                          {live ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              แสดงอยู่บนแผนที่
                            </span>
                          ) : pin.status === "pending" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800">
                              <Clock className="h-3.5 w-3.5" />
                              รอ Admin ตรวจสลิปอนุมัติ
                            </span>
                          ) : pin.status === "rejected" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-0.5 text-xs font-bold text-rose-800">
                              <AlertCircle className="h-3.5 w-3.5" />
                              สลิปไม่ผ่านการตรวจ
                            </span>
                          ) : pin.status === "suspended" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-0.5 text-xs font-bold text-white">
                              ถูกระงับโดยผู้ดูแลระบบ
                            </span>
                          ) : expInfo.expired ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-3 py-0.5 text-xs font-bold text-slate-700">
                              หมดอายุรายเดือน (ซ่อนจากแมป)
                            </span>
                          ) : !pin.is_available ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-3 py-0.5 text-xs font-bold text-slate-700">
                              ห้องเต็มชั่วคราว (ซ่อนจากแมป)
                            </span>
                          ) : null}

                          {hasPendingPayment && live && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                              ส่งสลิปต่ออายุแล้ว (รออนุมัติ +30 วัน)
                            </span>
                          )}

                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            {CATEGORY_LABELS[pin.category]}
                          </span>
                        </div>

                        <h2 className="mt-2 text-base font-bold text-slate-900 sm:text-lg">
                          {pin.title}
                        </h2>
                        <div className="mt-0.5 text-xs text-slate-500">
                          จ.{pin.province} {pin.address ? `• ${pin.address}` : ""} •{" "}
                          <strong className="text-emerald-700">
                            ฿{pin.price.toLocaleString()}/
                            {pin.price_unit === "day" ? "วัน" : "เดือน"}
                          </strong>
                        </div>

                        {/* Expiry countdown */}
                        <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                          <CalendarClock className="h-4 w-4 text-blue-600" />
                          <span>{expInfo.label}</span>
                        </div>

                        {/* Reject reason alert */}
                        {pin.reject_reason && (
                          <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                            <strong>หมายเหตุจาก Admin:</strong> {pin.reject_reason}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        {/* Renew / Re-submit slip button */}
                        {pin.status !== "suspended" && !hasPendingPayment && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenewPin(pin);
                              setRenewSlip(null);
                            }}
                            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            {pin.status === "rejected" ||
                            (pin.reject_reason && !pin.expires_at)
                              ? "แนบสลิปใหม่ส่งตรวจอีกครั้ง"
                              : expInfo.expired
                              ? "ต่ออายุเพื่อให้หมุดกลับมาแสดง (+30 วัน)"
                              : "ต่ออายุล่วงหน้า (+30 วัน)"}
                          </button>
                        )}

                        {/* Toggle Availability (Vacant / Full) */}
                        {pin.status === "active" && !expInfo.expired && (
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(pin)}
                            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {pin.is_available ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                                ตั้งเป็นห้องเต็มชั่วคราว
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5 text-emerald-600" />
                                เปิดเป็นห้องว่าง
                              </>
                            )}
                          </button>
                        )}

                        {/* Edit Pin Details */}
                        <button
                          type="button"
                          onClick={() => openEditModal(pin)}
                          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          แก้ไขข้อมูล / รูป ({pin.images.length}/10)
                        </button>

                        {/* Delete Pin */}
                        <button
                          type="button"
                          onClick={() => handleDelete(pin)}
                          className="ml-auto flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          ลบ
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal 1: Renew (+30 Days) or Re-submit Slip */}
      {renewPin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setRenewPin(null)}
        >
          <form
            onSubmit={handleSubmitRenewal}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {renewPin.expires_at
                    ? "ต่ออายุหมุดรายเดือน (+30 วัน)"
                    : "แนบสลิปโอนเงินใหม่"}
                </h3>
                <p className="text-xs text-slate-500">หมุด: {renewPin.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setRenewPin(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <PaymentQrBox
              settings={settings}
              slipFile={renewSlip}
              onSelectSlip={setRenewSlip}
              subtitle={
                renewPin.expires_at &&
                new Date(renewPin.expires_at).getTime() > Date.now()
                  ? "ต่ออายุล่วงหน้า: หมุดเดิมยังคงแสดงบนแผนที่ต่อเนื่อง และจะบวกเพิ่มให้อีก 30 วันต่อจากวันหมดอายุเดิม"
                  : "เมื่อ Admin กดอนุมัติ หมุดจะแสดงบนแผนที่ทันทีเป็นเวลา 30 วัน"
              }
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenewPin(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={submittingSlip || !renewSlip}
                className="rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
              >
                {submittingSlip ? "กำลังส่งสลิป..." : "ยืนยันส่งสลิปให้ Admin ตรวจ"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Edit Pin Details & Photos */}
      {editingPin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setEditingPin(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  แก้ไขข้อมูลหมุดที่พัก
                </h3>
                <p className="text-xs text-slate-500">
                  แก้ไขแล้วมีผลทันทีโดยไม่ต้องรอ Admin ตรวจซ้ำ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPin(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Map Picker */}
              <div className="h-56 w-full overflow-hidden rounded-2xl border border-slate-200">
                <LocationPickerMap
                  lat={editLat}
                  lng={editLng}
                  onChange={(nextLat, nextLng) => {
                    setEditLat(nextLat);
                    setEditLng(nextLng);
                    setEditProvince(findNearestProvince(nextLat, nextLng));
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    ชื่อที่พัก
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    ประเภท
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as PropertyCategory)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      ราคา (บาท)
                    </label>
                    <input
                      type="number"
                      required
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      หน่วย
                    </label>
                    <select
                      value={editPriceUnit}
                      onChange={(e) =>
                        setEditPriceUnit(e.target.value as "month" | "day")
                      }
                      className="w-full rounded-xl border border-slate-200 px-2 py-2 text-sm"
                    >
                      <option value="month">เดือน</option>
                      <option value="day">วัน</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    จังหวัด
                  </label>
                  <select
                    value={editProvince}
                    onChange={(e) => setEditProvince(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {THAI_PROVINCES.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    ที่อยู่ / จุดสังเกต
                  </label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    เบอร์โทรศัพท์
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Line ID
                  </label>
                  <input
                    type="text"
                    value={editLineId}
                    onChange={(e) => setEditLineId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    สิ่งอำนวยความสะดวก
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {AMENITY_OPTIONS.map((item) => {
                      const active = editAmenities.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() =>
                            setEditAmenities((prev) =>
                              prev.includes(item)
                                ? prev.filter((x) => x !== item)
                                : [...prev, item]
                            )
                          }
                          className={`rounded-xl border px-2.5 py-1 text-xs font-semibold ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-700"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    รายละเอียด
                  </label>
                  <textarea
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                  />
                </div>
              </div>

              {/* Photo Manager (Max 10) */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    รูปภาพที่พัก (สูงสุดไม่เกิน 10 รูป)
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {keptImages.length + newImageFiles.length} / 10 รูป
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {keptImages.map((src, idx) => (
                    <div
                      key={`kept-${idx}`}
                      className="relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setKeptImages((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  {newImagePreviews.map((src, idx) => (
                    <div
                      key={`new-${idx}`}
                      className="relative aspect-[4/3] overflow-hidden rounded-xl border-2 border-emerald-500"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setNewImageFiles((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  {keptImages.length + newImageFiles.length < 10 && (
                    <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-600 hover:border-emerald-500">
                      <ImagePlus className="h-5 w-5 text-emerald-600" />
                      <span className="mt-1">เพิ่มรูป</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (!e.target.files) return;
                          const room =
                            10 - (keptImages.length + newImageFiles.length);
                          const incoming = Array.from(e.target.files).slice(
                            0,
                            room
                          );
                          setNewImageFiles((prev) => [...prev, ...incoming]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditingPin(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingEdit ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
