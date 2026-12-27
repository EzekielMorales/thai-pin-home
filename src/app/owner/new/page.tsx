"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AMENITY_OPTIONS,
  CATEGORY_LABELS,
  PropertyCategory,
  SystemSettings,
  UserProfile,
} from "@/types";
import {
  createPinWithSlip,
  getCurrentUser,
  getSystemSettings,
  subscribeAuthChanges,
} from "@/lib/data-service";
import {
  findNearestProvince,
  NominatimResult,
  parseCoordinatesInput,
  searchPlaceInThailand,
  THAI_PROVINCES,
} from "@/lib/geo";
import { extractPlusCode, resolvePlusCodeInThailand } from "@/lib/plus-code";
import { INITIAL_DEMO_SETTINGS } from "@/lib/demo-data";
import PaymentQrBox from "@/components/PaymentQrBox";
import {
  ArrowLeft,
  FolderKanban,
  ImagePlus,
  LocateFixed,
  MapPin,
  Search,
  Send,
  X,
} from "lucide-react";

const LocationPickerMap = dynamic(
  () => import("@/components/LocationPickerMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-500">
        กำลังโหลดแผนที่ปักหมุด...
      </div>
    ),
  }
);

export default function OwnerNewPinPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_DEMO_SETTINGS);

  // Property Form State
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<PropertyCategory>("dorm");
  const [price, setPrice] = useState("4000");
  const [priceUnit, setPriceUnit] = useState<"month" | "day">("month");
  const [province, setProvince] = useState("กรุงเทพมหานคร");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState(13.7563);
  const [lng, setLng] = useState(100.5018);
  const [phone, setPhone] = useState("");
  const [lineId, setLineId] = useState("");
  const [description, setDescription] = useState("");
  const [amenities, setAmenities] = useState<string[]>([
    "แอร์",
    "เฟอร์นิเจอร์ครบ",
    "ฟรี Wi-Fi",
  ]);

  // Images (Max 10) & Payment Slip
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [slipFile, setSlipFile] = useState<File | null>(null);

  // Place search / Plus Code helper
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<NominatimResult[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [locationHint, setLocationHint] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getCurrentUser(), getSystemSettings()]).then(([u, s]) => {
      setSettings(s);
      if (!u) {
        router.replace("/auth?next=/owner/new");
        return;
      }
      setUser(u);
      if (u.phone) setPhone(u.phone);
      setCheckingAuth(false);
    });

    return subscribeAuthChanges((u) => {
      if (!u) {
        router.replace("/auth?next=/owner/new");
      } else {
        setUser(u);
      }
    });
  }, [router]);

  useEffect(() => {
    const urls = imageFiles.map((f) => URL.createObjectURL(f));
    setImagePreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [imageFiles]);

  function handleCoordinatePick(nextLat: number, nextLng: number) {
    setLat(nextLat);
    setLng(nextLng);
    setProvince(findNearestProvince(nextLat, nextLng));
  }

  function handleProvinceSelect(provName: string) {
    setProvince(provName);
    const info = THAI_PROVINCES.find((p) => p.name === provName);
    if (info) {
      setLat(info.lat);
      setLng(info.lng);
    }
  }

  function handleUseMyGps() {
    if (!navigator.geolocation) {
      setError("เบราว์เซอร์ของคุณไม่รองรับ GPS");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handleCoordinatePick(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setError("ไม่สามารถดึงพิกัด GPS ได้ กรุณาจิ้มเลือกจุดบนแผนที่แทน");
      }
    );
  }

  async function handlePlaceSearch() {
    const trimmed = placeQuery.trim();
    if (!trimmed) return;
    setSearchingPlace(true);
    setError(null);
    setLocationHint(null);
    try {
      // 1. Check if user pasted Decimal or DMS coordinates (e.g. `13°16'54.1"N 100°55'58.7"E` or `13.28169, 100.93297`)
      const parsedCoords = parseCoordinatesInput(trimmed);
      if (parsedCoords) {
        handleCoordinatePick(parsedCoords.lat, parsedCoords.lng);
        setPlaceResults([]);
        setLocationHint(
          `ปักหมุดไปยังพิกัด ${parsedCoords.lat.toFixed(6)}, ${parsedCoords.lng.toFixed(6)} แล้ว`
        );
        return;
      }

      // 2. Check if user pasted a Google Maps Plus Code (e.g. "7WJP+GF ตำบลแสนสุข อำเภอเมืองชลบุรี ชลบุรี")
      const plusExtracted = extractPlusCode(trimmed);
      if (plusExtracted) {
        const decoded = await resolvePlusCodeInThailand(trimmed, { lat, lng });
        if (decoded) {
          handleCoordinatePick(decoded.lat, decoded.lng);
          setPlaceResults([]);
          if (!address.trim() && plusExtracted.locality) {
            setAddress(plusExtracted.locality);
          }
          setLocationHint(
            `แปลง Plus Code (${decoded.fullCode}) เป็นพิกัด ${decoded.lat.toFixed(
              6
            )}, ${decoded.lng.toFixed(6)} เรียบร้อยแล้ว`
          );
          return;
        }
      }

      // 3. Normal place name / address search via /api/geocode
      const res = await searchPlaceInThailand(trimmed);
      setPlaceResults(res);
      if (res.length > 0) {
        const firstLat = parseFloat(res[0].lat);
        const firstLng = parseFloat(res[0].lon);
        handleCoordinatePick(firstLat, firstLng);
        if (!address.trim()) {
          setAddress(trimmed);
        }
        setLocationHint(
          res.length === 1
            ? `ปักหมุดไปยัง "${res[0].display_name}" แล้ว`
            : `เลื่อนแผนที่ไปที่ "${res[0].display_name}" แล้ว (เลือกจุดที่แม่นยำขึ้นจากรายการด้านบนได้)`
        );
      } else {
        setLocationHint(
          "ไม่พบสถานที่นี้ ลองใส่ชื่ออำเภอ/จังหวัด หรือวาง Google Maps Plus Code เช่น 7WJP+GF ตำบลแสนสุข อำเภอเมืองชลบุรี ชลบุรี"
        );
      }
    } finally {
      setSearchingPlace(false);
    }
  }

  function handleAddImages(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files);
    const combined = [...imageFiles, ...incoming];
    if (combined.length > 10) {
      setError("อัปโหลดรูปภาพที่พักได้สูงสุดไม่เกิน 10 รูปครับ");
      setImageFiles(combined.slice(0, 10));
      return;
    }
    setError(null);
    setImageFiles(combined);
  }

  function toggleAmenity(item: string) {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);

    const parsedPrice = Number(price);
    if (!title.trim()) {
      setError("กรุณากรอกชื่อหอพักหรือที่พัก");
      return;
    }
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setError("กรุณากรอกราคาค่าเช่าให้ถูกต้อง");
      return;
    }
    if (!phone.trim()) {
      setError("กรุณากรอกเบอร์โทรศัพท์เพื่อให้ผู้เช่าโทรติดต่อได้");
      return;
    }
    if (imageFiles.length === 0) {
      setError("กรุณาอัปโหลดรูปภาพที่พักอย่างน้อย 1 รูป (สูงสุด 10 รูป)");
      return;
    }
    if (!slipFile) {
      setError("กรุณาแนบรูปสลิปโอนเงินก่อนกดยืนยันปักหมุด");
      return;
    }

    setSubmitting(true);
    try {
      await createPinWithSlip(
        user,
        {
          title: title.trim(),
          category,
          price: parsedPrice,
          price_unit: priceUnit,
          province,
          address: address.trim(),
          lat,
          lng,
          description: description.trim(),
          phone: phone.trim(),
          line_id: lineId.trim(),
          amenities,
        },
        imageFiles,
        slipFile
      );
      router.push("/owner/pins");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึกหมุด"
      );
      setSubmitting(false);
    }
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        กำลังตรวจสอบสิทธิ์ผู้ใช้งาน...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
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
                ปักหมุดปล่อยเช่าที่พักใหม่
              </h1>
              <p className="text-xs text-slate-500">
                บัญชี: {user?.full_name || user?.email}
              </p>
            </div>
          </div>

          <Link
            href="/owner/pins"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            <FolderKanban className="h-4 w-4 text-emerald-600" />
            หมุดของฉัน
          </Link>
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="mx-auto mt-6 max-w-5xl space-y-6 px-4"
      >
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* Section 1: Pick Map Coordinates */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. เลือกตำแหน่งหมุดบนแผนที่ OpenStreetMap
              </h2>
              <p className="text-xs text-slate-500">
                จิ้มบนแผนที่หรือลากตัวหมุดสีเขียวให้ตรงกับตำแหน่งหอพัก/บ้านเช่าของคุณ
              </p>
            </div>
            <button
              type="button"
              onClick={handleUseMyGps}
              className="flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              <LocateFixed className="h-4 w-4" />
              ใช้พิกัด GPS ที่ฉันยืนอยู่
            </button>
          </div>

          {/* Search place / Plus Code bar */}
          <div className="relative mt-3 flex gap-2">
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => setPlaceQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handlePlaceSearch();
                }
              }}
              placeholder="วาง Plus Code (เช่น 7WJP+GF ตำบลแสนสุข อำเภอเมืองชลบุรี ชลบุรี) หรือค้นหาสถานที่..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs outline-none focus:border-blue-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={handlePlaceSearch}
              disabled={searchingPlace}
              className="flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Search className="h-3.5 w-3.5" />
              {searchingPlace ? "กำลังแปลง..." : "ค้นหา / ปักจุด"}
            </button>

            {placeResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                {placeResults.map((item) => (
                  <button
                    key={item.place_id}
                    type="button"
                    onClick={() => {
                      handleCoordinatePick(
                        parseFloat(item.lat),
                        parseFloat(item.lon)
                      );
                      setPlaceResults([]);
                    }}
                    className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-blue-50"
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{item.display_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 h-72 w-full overflow-hidden rounded-2xl border border-slate-200 sm:h-80">
            <LocationPickerMap
              lat={lat}
              lng={lng}
              onChange={handleCoordinatePick}
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                จังหวัด <span className="text-rose-600">*</span>
              </label>
              <select
                value={province}
                onChange={(e) => handleProvinceSelect(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
              >
                {THAI_PROVINCES.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                ที่อยู่ / จุดสังเกตใกล้เคียง
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="เช่น ซอยรัชดา 14 ห่าง MRT ห้วยขวาง 400 เมตร"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>
              พิกัดที่เลือก: {lat.toFixed(6)}, {lng.toFixed(6)}
            </span>
            {locationHint && (
              <span className="font-semibold text-emerald-700">
                {locationHint}
              </span>
            )}
          </div>
        </section>

        {/* Section 2: Property Details */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-900">
            2. รายละเอียดที่พักและช่องทางติดต่อ
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                ชื่อหอพัก / บ้านเช่า / โครงการ <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น บ้านสบาย เรสซิเดนซ์ (ห้องแอร์เฟอร์ครบ)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                ประเภทที่พัก <span className="text-rose-600">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const val = e.target.value as PropertyCategory;
                  setCategory(val);
                  if (val === "daily") setPriceUnit("day");
                  else setPriceUnit("month");
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-600"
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
                  ราคาเช่าเริ่มต้น (บาท) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  หน่วย
                </label>
                <select
                  value={priceUnit}
                  onChange={(e) =>
                    setPriceUnit(e.target.value as "month" | "day")
                  }
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2.5 text-sm outline-none focus:border-emerald-600"
                >
                  <option value="month">ต่อเดือน</option>
                  <option value="day">ต่อวัน</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                เบอร์โทรศัพท์ติดต่อ <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="เช่น 081-234-5678"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Line ID (ถ้ามี)
              </label>
              <input
                type="text"
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                placeholder="เช่น @my_dorm"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                สิ่งอำนวยความสะดวกหลัก
              </label>
              <div className="flex flex-wrap gap-2">
                {AMENITY_OPTIONS.map((item) => {
                  const checked = amenities.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleAmenity(item)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        checked
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {checked ? "✓ " : "+ "}
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                รายละเอียดเพิ่มเติม (ค่าน้ำ ค่าไฟ มัดจำ กฎหอพัก ฯลฯ)
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="ระบุรายละเอียดห้องพัก ค่าน้ำ ค่าไฟ สัญญาเช่า หรือจุดเด่นของที่พัก..."
                className="w-full rounded-xl border border-slate-200 p-3.5 text-sm outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Photos (Max 10) */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. รูปภาพที่พัก (สูงสุดไม่เกิน 10 รูป){" "}
                <span className="text-rose-600">*</span>
              </h2>
              <p className="text-xs text-slate-500">
                ระบบจะปรับขนาดรูปให้อัตโนมัติเพื่อให้คนหาหอเปิดดูได้รวดเร็ว
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
              {imageFiles.length} / 10 รูป
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {imagePreviews.map((src, idx) => (
              <div
                key={idx}
                className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={`รูปที่ ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                {idx === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    รูปปก
                  </span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setImageFiles((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {imageFiles.length < 10 && (
              <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-center transition hover:border-emerald-500 hover:bg-emerald-50/50">
                <ImagePlus className="h-7 w-7 text-emerald-600" />
                <span className="mt-1.5 text-xs font-bold text-slate-700">
                  เพิ่มรูปภาพ
                </span>
                <span className="text-[10px] text-slate-400">
                  เหลืออีก {10 - imageFiles.length} รูป
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleAddImages(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        </section>

        {/* Section 4: QR Code Payment & Slip Upload */}
        <section>
          <PaymentQrBox
            settings={settings}
            slipFile={slipFile}
            onSelectSlip={setSlipFile}
            subtitle="สแกน QR เพื่อชำระค่าปักหมุดรายเดือน (30 วัน) แล้วแนบสลิปก่อนกดส่ง"
          />
        </section>

        {/* Submit Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-8 py-4 text-base font-extrabold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700 disabled:opacity-50 sm:w-auto"
          >
            <Send className="h-5 w-5" />
            {submitting
              ? "กำลังอัปโหลดรูปและส่งข้อมูล..."
              : "ส่งข้อมูลปักหมุดพร้อมสลิปให้ Admin อนุมัติ"}
          </button>
        </div>
      </form>
    </div>
  );
}
