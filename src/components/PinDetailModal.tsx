"use client";

import { useEffect, useState } from "react";
import { CATEGORY_LABELS, PropertyPin } from "@/types";
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Images,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  Sparkles,
  X,
} from "lucide-react";

interface PinDetailModalProps {
  pin: PropertyPin | null;
  distanceKm?: number | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onClose: () => void;
  onFocusMap?: (pin: PropertyPin) => void;
}

type DrawerTab = "overview" | "photos" | "about";

const SAVED_PINS_KEY = "tph_saved_pins";

export default function PinDetailModal({
  pin,
  distanceKm,
  collapsed,
  onToggleCollapse,
  onClose,
  onFocusMap,
}: PinDetailModalProps) {
  const [activeTab, setActiveTab] = useState<DrawerTab>("overview");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [copiedText, setCopiedText] = useState<"line" | "share" | "phone" | null>(
    null
  );
  const [savedIds, setSavedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_PINS_KEY);
      if (raw) setSavedIds(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    setActiveTab("overview");
    setLightboxIndex(null);
  }, [pin?.id]);

  if (!pin) return null;

  const images = pin.images.length > 0 ? pin.images : [];
  const cleanPhoneHref = `tel:${pin.phone.replace(/[^0-9+]/g, "")}`;
  const isSaved = savedIds.includes(pin.id);

  function triggerCopied(kind: "line" | "share" | "phone") {
    setCopiedText(kind);
    setTimeout(() => {
      setCopiedText((curr) => (curr === kind ? null : curr));
    }, 2000);
  }

  function handleToggleSave() {
    if (!pin) return;
    const next = isSaved
      ? savedIds.filter((id) => id !== pin.id)
      : [...savedIds, pin.id];
    setSavedIds(next);
    try {
      localStorage.setItem(SAVED_PINS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function handleCopyLine() {
    if (!pin?.line_id) return;
    navigator.clipboard.writeText(pin.line_id);
    triggerCopied("line");
  }

  function handleCopyPhone() {
    if (!pin) return;
    navigator.clipboard.writeText(pin.phone);
    triggerCopied("phone");
  }

  async function handleShare() {
    if (!pin) return;
    const shareUrl = `${window.location.origin}/?pin=${encodeURIComponent(
      pin.id
    )}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: pin.title,
          text: `${pin.title} - ฿${pin.price.toLocaleString()}/${
            pin.price_unit === "day" ? "วัน" : "เดือน"
          }`,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported, fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    triggerCopied("share");
  }

  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`;

  return (
    <>
      {/* Google Maps-style Left Side Panel (Desktop: Left Drawer, Mobile: Bottom/Left Sheet) */}
      <aside
        className={`fixed bottom-0 left-0 top-0 z-[1050] flex transition-transform duration-300 ease-out sm:bottom-3 sm:left-3 sm:top-3 ${
          collapsed
            ? "-translate-x-full sm:-translate-x-[calc(100%+12px)]"
            : "translate-x-0"
        }`}
      >
        {/* Main White Panel Card */}
        <div className="relative flex h-full w-screen flex-col overflow-hidden bg-white shadow-2xl ring-1 ring-slate-900/10 sm:w-[400px] sm:rounded-3xl md:w-[420px]">
          {/* Top Search-style Header Bar inside Panel (like Google Maps) */}
          <div className="absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2 rounded-full bg-white/95 px-4 py-2 shadow-md ring-1 ring-slate-200/80 backdrop-blur-md">
            <button
              type="button"
              onClick={() => onFocusMap?.(pin)}
              className="truncate text-left text-sm font-semibold text-slate-800 hover:text-emerald-700"
              title="ซูมไปที่หมุดนี้"
            >
              {pin.title}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดแผงรายละเอียด"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto">
            {/* Hero Cover Image */}
            <div className="relative h-56 w-full bg-slate-900 sm:h-60">
              {images.length > 0 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={images[0]}
                  alt={pin.title}
                  onClick={() => setLightboxIndex(0)}
                  className="h-full w-full cursor-pointer object-cover transition hover:opacity-95"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  ไม่มีรูปภาพที่พัก
                </div>
              )}

              {/* Bottom-left "ดูรูปภาพ" Pill Overlay (Matches Google Maps screenshot) */}
              {images.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(0)}
                  className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white shadow backdrop-blur-md transition hover:bg-slate-900"
                >
                  <Images className="h-3.5 w-3.5" />
                  ดูรูปภาพ ({images.length})
                </button>
              )}

              {typeof distanceKm === "number" && (
                <span className="absolute bottom-3 right-3 rounded-xl bg-blue-600/90 px-2.5 py-1 text-xs font-semibold text-white shadow backdrop-blur-md">
                  ห่าง {distanceKm.toFixed(1)} กม.
                </span>
              )}
            </div>

            {/* Title, Price & Category Header */}
            <div className="px-5 pb-3 pt-4">
              <h2 className="text-xl font-bold leading-snug text-slate-900">
                {pin.title}
              </h2>

              <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-extrabold text-teal-700">
                  ฿{pin.price.toLocaleString()}
                  <span className="text-xs font-medium text-slate-500">
                    {" "}
                    / {pin.price_unit === "day" ? "วัน" : "เดือน"}
                  </span>
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-sm font-medium text-slate-600">
                  {CATEGORY_LABELS[pin.category]}
                </span>
              </div>
            </div>

            {/* Google Maps-style Underline Tabs: ภาพรวม | รูปภาพ | เกี่ยวกับ */}
            <div className="grid grid-cols-3 border-b border-slate-200 px-2">
              {(
                [
                  { id: "overview", label: "ภาพรวม" },
                  { id: "photos", label: `รูปภาพ (${images.length})` },
                  { id: "about", label: "เกี่ยวกับ" },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative py-2.5 text-center text-xs font-bold transition ${
                      active
                        ? "text-teal-700"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span className="absolute bottom-0 left-1/2 h-[3px] w-12 -translate-x-1/2 rounded-t-full bg-teal-700" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div>
                {/* Circular Action Icons Row (Matches Google Maps screenshot) */}
                <div className="grid grid-cols-5 gap-1 border-b border-slate-100 px-3 py-4">
                  {/* Primary Action: Call Owner */}
                  <a
                    href={cleanPhoneHref}
                    className="group flex flex-col items-center gap-1.5 text-center"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-700 text-white shadow-sm transition group-hover:bg-teal-800">
                      <Phone className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-semibold text-teal-800">
                      โทรเลย
                    </span>
                  </a>

                  {/* Directions */}
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex flex-col items-center gap-1.5 text-center"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cyan-50 text-teal-700 transition group-hover:bg-cyan-100">
                      <Navigation className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-medium text-teal-800">
                      เส้นทาง
                    </span>
                  </a>

                  {/* Save / Bookmark */}
                  <button
                    type="button"
                    onClick={handleToggleSave}
                    className="group flex flex-col items-center gap-1.5 text-center"
                  >
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                        isSaved
                          ? "bg-amber-100 text-amber-700"
                          : "bg-cyan-50 text-teal-700 group-hover:bg-cyan-100"
                      }`}
                    >
                      <Bookmark
                        className={`h-5 w-5 ${isSaved ? "fill-amber-600" : ""}`}
                      />
                    </span>
                    <span className="text-[11px] font-medium text-teal-800">
                      {isSaved ? "บันทึกแล้ว" : "บันทึก"}
                    </span>
                  </button>

                  {/* Line ID */}
                  <button
                    type="button"
                    disabled={!pin.line_id}
                    onClick={handleCopyLine}
                    className="group flex flex-col items-center gap-1.5 text-center disabled:opacity-40"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cyan-50 text-teal-700 transition group-hover:bg-cyan-100">
                      {copiedText === "line" ? (
                        <Check className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <MessageCircle className="h-5 w-5" />
                      )}
                    </span>
                    <span className="text-[11px] font-medium text-teal-800">
                      {copiedText === "line" ? "คัดลอกแล้ว" : "แอดไลน์"}
                    </span>
                  </button>

                  {/* Share */}
                  <button
                    type="button"
                    onClick={handleShare}
                    className="group flex flex-col items-center gap-1.5 text-center"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cyan-50 text-teal-700 transition group-hover:bg-cyan-100">
                      {copiedText === "share" ? (
                        <Check className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Share2 className="h-5 w-5" />
                      )}
                    </span>
                    <span className="text-[11px] font-medium text-teal-800">
                      {copiedText === "share" ? "คัดลอกลิงก์" : "แชร์"}
                    </span>
                  </button>
                </div>

                {/* Description Summary Section */}
                {pin.description && (
                  <div className="border-b border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                    {pin.description}
                  </div>
                )}

                {/* Info List Rows (Address, Phone, Line, Coordinates) */}
                <div className="divide-y divide-slate-100">
                  <div className="flex items-start gap-3.5 px-5 py-3.5">
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
                    <div className="text-sm text-slate-800">
                      {pin.address ? `${pin.address} ` : ""}จ.{pin.province}
                      <div className="mt-0.5 text-xs text-slate-400">
                        พิกัด {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <a
                      href={cleanPhoneHref}
                      className="flex items-center gap-3.5 text-sm font-semibold text-slate-900 hover:text-teal-700"
                    >
                      <Phone className="h-5 w-5 shrink-0 text-teal-700" />
                      <span>{pin.phone}</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyPhone}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                    >
                      {copiedText === "phone" ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          คัดลอกแล้ว
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          คัดลอก
                        </>
                      )}
                    </button>
                  </div>

                  {pin.line_id && (
                    <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="flex items-center gap-3.5 text-sm text-slate-800">
                        <MessageCircle className="h-5 w-5 shrink-0 text-teal-700" />
                        <span>Line ID: {pin.line_id}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyLine}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                      >
                        {copiedText === "line" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            คัดลอกแล้ว
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            คัดลอก
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Amenities Chips */}
                {pin.amenities.length > 0 && (
                  <div className="border-t border-slate-100 px-5 py-4">
                    <div className="mb-2.5 text-xs font-bold text-slate-500">
                      สิ่งอำนวยความสะดวก
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {pin.amenities.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-900"
                        >
                          <Sparkles className="h-3 w-3 text-teal-600" />
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Photo Preview Grid at Bottom of Overview */}
                {images.length > 1 && (
                  <div className="border-t border-slate-100 px-5 py-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">
                        รูปภาพที่พัก ({images.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab("photos")}
                        className="text-xs font-semibold text-teal-700 hover:underline"
                      >
                        ดูทั้งหมด
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {images.slice(0, 6).map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setLightboxIndex(idx)}
                          className="aspect-square overflow-hidden rounded-xl bg-slate-100"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={src}
                            alt={`รูปที่ ${idx + 1}`}
                            className="h-full w-full object-cover transition hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ALL PHOTOS (Up to 10) */}
            {activeTab === "photos" && (
              <div className="grid grid-cols-2 gap-2.5 p-4">
                {images.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`รูปที่ ${idx + 1}`}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                    />
                    <span className="absolute bottom-1.5 right-1.5 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {idx + 1}/{images.length}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* TAB 3: ABOUT & FULL DETAILS */}
            {activeTab === "about" && (
              <div className="space-y-4 p-5 text-sm text-slate-700">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    ประเภทและอัตราค่าเช่า
                  </h3>
                  <p className="mt-1 font-semibold text-slate-900">
                    {CATEGORY_LABELS[pin.category]} • ฿
                    {pin.price.toLocaleString()} ต่อ
                    {pin.price_unit === "day" ? "วัน" : "เดือน"}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    รายละเอียดจากเจ้าของที่พัก
                  </h3>
                  <p className="mt-1 leading-relaxed whitespace-pre-line">
                    {pin.description || "ไม่ได้ระบุรายละเอียดเพิ่มเติม"}
                  </p>
                </div>

                {pin.amenities.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                      สิ่งอำนวยความสะดวกที่มีให้
                    </h3>
                    <ul className="mt-2 grid grid-cols-2 gap-2">
                      {pin.amenities.map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-1.5 text-xs font-medium text-slate-800"
                        >
                          <Check className="h-4 w-4 text-teal-600" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sticky Bottom Direct Call Bar */}
          <div className="border-t border-slate-100 bg-white p-3.5">
            <a
              href={cleanPhoneHref}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-teal-800"
            >
              <Phone className="h-4 w-4" />
              โทรติดต่อเจ้าของ: {pin.phone}
            </a>
          </div>
        </div>

        {/* Google Maps-style Collapse/Expand Handle Tab (`<` / `>`) on Right Edge */}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? "เปิดแผงรายละเอียด" : "ย่อแผงด้านข้าง"}
          className="hidden sm:flex my-auto h-12 w-6 items-center justify-center rounded-r-xl border border-l-0 border-slate-200 bg-white text-slate-600 shadow-md transition hover:bg-slate-50 hover:text-slate-900"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </aside>

      {/* Re-open Floating Tab when Collapsed on Desktop */}
      {collapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          title="เปิดแผงรายละเอียดหมุดที่เลือก"
          className="fixed left-0 top-1/2 z-[1050] -translate-y-1/2 flex items-center gap-1 rounded-r-2xl border border-l-0 border-slate-200 bg-white px-2.5 py-3 text-xs font-bold text-slate-800 shadow-lg transition hover:bg-slate-50"
        >
          <ChevronRight className="h-4 w-4 text-teal-700" />
        </button>
      )}

      {/* Full-Screen Photo Lightbox when clicking "ดูรูปภาพ" or any photo */}
      {lightboxIndex !== null && images.length > 0 && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex(
                  (lightboxIndex - 1 + images.length) % images.length
                );
              }}
              className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          <div
            className="max-h-[85vh] max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[lightboxIndex]}
              alt={`${pin.title} - รูปที่ ${lightboxIndex + 1}`}
              className="max-h-[80vh] w-auto rounded-2xl object-contain shadow-2xl"
            />
            <div className="mt-3 text-center text-xs font-medium text-slate-300">
              รูปที่ {lightboxIndex + 1} จาก {images.length} — {pin.title}
            </div>
          </div>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex((lightboxIndex + 1) % images.length);
              }}
              className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      )}
    </>
  );
}
