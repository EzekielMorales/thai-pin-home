"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AreaFilterMode,
  CATEGORY_LABELS,
  PropertyCategory,
  PropertyPin,
  UserProfile,
} from "@/types";
import {
  getActivePublicPins,
  getCurrentUser,
  signOut,
  subscribeAuthChanges,
} from "@/lib/data-service";
import {
  haversineDistanceKm,
  NominatimResult,
  parseCoordinatesInput,
  RADIUS_OPTIONS_KM,
  searchPlaceInThailand,
  THAI_PROVINCES,
  THAILAND_OVERVIEW,
} from "@/lib/geo";
import { extractPlusCode, resolvePlusCodeInThailand } from "@/lib/plus-code";
import type { MapViewportCommand } from "@/components/FullScreenOsmMap";
import PinDetailModal from "@/components/PinDetailModal";
import {
  Crosshair,
  FolderKanban,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";

const FullScreenOsmMap = dynamic(
  () => import("@/components/FullScreenOsmMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-100 text-sm font-medium text-slate-500">
        กำลังโหลดแผนที่ OpenStreetMap...
      </div>
    ),
  }
);

type PriceRangeKey = "all" | "under_3500" | "3500_6000" | "6000_10000" | "over_10000";

export default function HomePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [allPins, setAllPins] = useState<PropertyPin[]>([]);
  const [selectedPin, setSelectedPin] = useState<PropertyPin | null>(null);
  const [drawerCollapsed, setDrawerCollapsed] = useState(false);

  // Filters
  const [areaMode, setAreaMode] = useState<AreaFilterMode>("country");
  const [selectedProvince, setSelectedProvince] = useState<string>("กรุงเทพมหานคร");
  const [radiusKm, setRadiusKm] = useState<number>(10);
  const [radiusCenter, setRadiusCenter] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [pickCenterMode, setPickCenterMode] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<PropertyCategory | "all">("all");
  const [priceFilter, setPriceFilter] = useState<PriceRangeKey>("all");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Place search (Nominatim)
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<NominatimResult[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const [viewportCmd, setViewportCmd] = useState<MapViewportCommand>({
    lat: THAILAND_OVERVIEW.lat,
    lng: THAILAND_OVERVIEW.lng,
    zoom: THAILAND_OVERVIEW.zoom,
    seq: 0,
  });

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const loadData = useCallback(async () => {
    const [currentUser, pins] = await Promise.all([
      getCurrentUser(),
      getActivePublicPins(),
    ]);
    setUser(currentUser);
    setAllPins(pins);

    if (typeof window !== "undefined") {
      const sharedId = new URLSearchParams(window.location.search).get("pin");
      if (sharedId) {
        const matched = pins.find((p) => p.id === sharedId);
        if (matched) {
          setSelectedPin(matched);
          setDrawerCollapsed(false);
          setViewportCmd((prev) => ({
            lat: matched.lat,
            lng: matched.lng,
            zoom: 14,
            seq: prev.seq + 1,
          }));
        }
      }
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsub = subscribeAuthChanges(setUser);
    const onRefresh = () => loadData();
    window.addEventListener("tph-data-updated", onRefresh);

    // Fetch current GPS position (with IP & Bangkok fallback so the yellow person marker always appears)
    let cancelled = false;
    const applyFallbackLocation = async () => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const res = await fetch("https://ipwho.is/", { signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && typeof data.latitude === "number" && typeof data.longitude === "number") {
            setUserLocation({ lat: data.latitude, lng: data.longitude });
            return;
          }
        }
      } catch {
        // ignore network fallback error
      }
      if (!cancelled) {
        setUserLocation({ lat: 13.7563, lng: 100.5018 });
      }
    };

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!cancelled) {
            setUserLocation({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            });
          }
        },
        () => {
          applyFallbackLocation();
        },
        { enableHighAccuracy: false, timeout: 5000 }
      );
    } else {
      applyFallbackLocation();
    }

    return () => {
      cancelled = true;
      unsub();
      window.removeEventListener("tph-data-updated", onRefresh);
    };
  }, [loadData]);

  function zoomForRadius(km: number): number {
    if (km <= 10) return 12;
    if (km <= 20) return 11;
    if (km <= 30) return 10;
    return 9;
  }

  function handleSelectCountry() {
    setAreaMode("country");
    setPickCenterMode(false);
    setViewportCmd((prev) => ({
      lat: THAILAND_OVERVIEW.lat,
      lng: THAILAND_OVERVIEW.lng,
      zoom: THAILAND_OVERVIEW.zoom,
      seq: prev.seq + 1,
    }));
  }

  function handleSelectProvince(provName: string) {
    setAreaMode("province");
    setSelectedProvince(provName);
    setPickCenterMode(false);
    const info = THAI_PROVINCES.find((p) => p.name === provName);
    if (info) {
      setViewportCmd((prev) => ({
        lat: info.lat,
        lng: info.lng,
        zoom: 11,
        seq: prev.seq + 1,
      }));
    }
  }

  function requestGpsRadius(targetKm = radiusKm) {
    setAreaMode("radius");
    setRadiusKm(targetKm);
    setPickCenterMode(false);

    const existingCenter =
      radiusCenter ||
      (userLocation
        ? {
            lat: userLocation.lat,
            lng: userLocation.lng,
            label: "ตำแหน่งปัจจุบันของคุณ",
          }
        : null);

    if (existingCenter) {
      if (!radiusCenter) setRadiusCenter(existingCenter);
      setViewportCmd((prev) => ({
        lat: existingCenter.lat,
        lng: existingCenter.lng,
        zoom: zoomForRadius(targetKm),
        seq: prev.seq + 1,
      }));
      return;
    }

    if (!navigator.geolocation) {
      const fallback = {
        lat: 13.7563,
        lng: 100.5018,
        label: "ใจกลางกรุงเทพฯ (เบราว์เซอร์ไม่รองรับ GPS)",
      };
      setRadiusCenter(fallback);
      setViewportCmd((prev) => ({
        lat: fallback.lat,
        lng: fallback.lng,
        zoom: zoomForRadius(targetKm),
        seq: prev.seq + 1,
      }));
      showToast("ไม่พบ GPS — ตั้งจุดเริ่มต้นที่กรุงเทพฯ (ลากจุดสีน้ำเงินเพื่อย้ายได้)");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(coords);
        const nextCenter = {
          ...coords,
          label: "ตำแหน่งปัจจุบันของคุณ",
        };
        setRadiusCenter(nextCenter);
        setViewportCmd((prev) => ({
          lat: nextCenter.lat,
          lng: nextCenter.lng,
          zoom: zoomForRadius(targetKm),
          seq: prev.seq + 1,
        }));
      },
      () => {
        setGpsLoading(false);
        const fallback = userLocation
          ? {
              lat: userLocation.lat,
              lng: userLocation.lng,
              label: "ตำแหน่งปัจจุบันของคุณ",
            }
          : {
              lat: 13.7563,
              lng: 100.5018,
              label: "กรุงเทพฯ (กดจิ้มแผนที่หรือค้นหาเพื่อย้ายจุดได้)",
            };
        setRadiusCenter(fallback);
        setViewportCmd((prev) => ({
          lat: fallback.lat,
          lng: fallback.lng,
          zoom: zoomForRadius(targetKm),
          seq: prev.seq + 1,
        }));
        if (!userLocation) {
          showToast(
            "ไม่ได้รับสิทธิ์ GPS — ตั้งจุดเริ่มต้นที่กรุงเทพฯ คุณสามารถกดจิ้มแมปหรือค้นหาสถานที่เพื่อย้ายจุดได้"
          );
        }
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }

  function forceLocateMe() {
    if (!navigator.geolocation) {
      showToast("เบราว์เซอร์ของคุณไม่รองรับการดึงพิกัด GPS");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(coords);
        const nextCenter = {
          ...coords,
          label: "ตำแหน่งปัจจุบันของคุณ",
        };
        setAreaMode("radius");
        setRadiusCenter(nextCenter);
        setViewportCmd((prev) => ({
          lat: nextCenter.lat,
          lng: nextCenter.lng,
          zoom: zoomForRadius(radiusKm),
          seq: prev.seq + 1,
        }));
        showToast("อัปเดตตำแหน่ง GPS รอบตัวคุณแล้ว");
      },
      () => {
        setGpsLoading(false);
        if (userLocation) {
          setAreaMode("radius");
          setRadiusCenter({
            lat: userLocation.lat,
            lng: userLocation.lng,
            label: "ตำแหน่งปัจจุบันของคุณ",
          });
          setViewportCmd((prev) => ({
            lat: userLocation.lat,
            lng: userLocation.lng,
            zoom: zoomForRadius(radiusKm),
            seq: prev.seq + 1,
          }));
          showToast("ใช้ตำแหน่งล่าสุดของคุณบนแผนที่แล้ว (ลากตัวคนสีเหลืองเพื่อปรับจุดได้)");
        } else {
          showToast("ไม่สามารถดึง GPS ได้ กรุณาอนุญาตการเข้าถึงตำแหน่งหรือจิ้มจุดบนแผนที่แทน");
        }
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }

  async function handleSearchPlace(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = placeQuery.trim();
    if (!trimmed) return;
    setSearchingPlace(true);
    try {
      const parsedCoords = parseCoordinatesInput(trimmed);
      if (parsedCoords) {
        setPlaceResults([]);
        setAreaMode("radius");
        setRadiusCenter({
          lat: parsedCoords.lat,
          lng: parsedCoords.lng,
          label: trimmed,
        });
        setViewportCmd((prev) => ({
          lat: parsedCoords.lat,
          lng: parsedCoords.lng,
          zoom: zoomForRadius(radiusKm),
          seq: prev.seq + 1,
        }));
        return;
      }

      const plusExtracted = extractPlusCode(trimmed);
      if (plusExtracted) {
        const decoded = await resolvePlusCodeInThailand(
          trimmed,
          radiusCenter || userLocation || undefined
        );
        if (decoded) {
          setPlaceResults([]);
          setAreaMode("radius");
          setRadiusCenter({
            lat: decoded.lat,
            lng: decoded.lng,
            label: trimmed,
          });
          setViewportCmd((prev) => ({
            lat: decoded.lat,
            lng: decoded.lng,
            zoom: zoomForRadius(radiusKm),
            seq: prev.seq + 1,
          }));
          return;
        }
      }

      const results = await searchPlaceInThailand(trimmed);
      setPlaceResults(results);
      if (results.length === 0) {
        showToast("ไม่พบชื่อสถานที่นี้ ลองระบุชื่อเขต จังหวัด หรือ Plus Code");
      }
    } finally {
      setSearchingPlace(false);
    }
  }

  function handleSelectPlaceResult(item: NominatimResult) {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    const shortLabel = item.display_name.split(",")[0] || "จุดที่ค้นหา";
    setPlaceResults([]);
    setPlaceQuery(shortLabel);
    setAreaMode("radius");
    setRadiusCenter({ lat, lng, label: shortLabel });
    setViewportCmd((prev) => ({
      lat,
      lng,
      zoom: zoomForRadius(radiusKm),
      seq: prev.seq + 1,
    }));
  }

  const handlePickRadiusCenter = useCallback(
    (lat: number, lng: number) => {
      setAreaMode("radius");
      setRadiusCenter({
        lat,
        lng,
        label: `พิกัดที่เลือก (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      });
      setPickCenterMode(false);
    },
    []
  );

  // Filter pins according to Area + Category + Price
  const filteredPins = useMemo(() => {
    return allPins.filter((pin) => {
      if (categoryFilter !== "all" && pin.category !== categoryFilter) {
        return false;
      }

      if (priceFilter === "under_3500" && pin.price > 3500) return false;
      if (priceFilter === "3500_6000" && (pin.price < 3500 || pin.price > 6000))
        return false;
      if (
        priceFilter === "6000_10000" &&
        (pin.price < 6000 || pin.price > 10000)
      )
        return false;
      if (priceFilter === "over_10000" && pin.price <= 10000) return false;

      if (areaMode === "province") {
        return pin.province === selectedProvince;
      }

      if (areaMode === "radius" && radiusCenter) {
        const dist = haversineDistanceKm(
          radiusCenter.lat,
          radiusCenter.lng,
          pin.lat,
          pin.lng
        );
        return dist <= radiusKm;
      }

      return true;
    });
  }, [
    allPins,
    areaMode,
    selectedProvince,
    radiusCenter,
    radiusKm,
    categoryFilter,
    priceFilter,
  ]);

  const selectedPinDistance = useMemo(() => {
    const origin = radiusCenter || userLocation;
    if (!selectedPin || !origin) return null;
    return haversineDistanceKm(
      origin.lat,
      origin.lng,
      selectedPin.lat,
      selectedPin.lng
    );
  }, [selectedPin, radiusCenter, userLocation]);

  return (
    <main className="relative h-screen w-screen overflow-hidden select-none">
      {/* 100% Full-Screen OpenStreetMap */}
      <FullScreenOsmMap
        pins={filteredPins}
        selectedPinId={selectedPin?.id || null}
        onSelectPin={(pin) => {
          setSelectedPin(pin);
          setDrawerCollapsed(false);
        }}
        viewportCommand={viewportCmd}
        radiusCenter={areaMode === "radius" ? radiusCenter : null}
        radiusKm={areaMode === "radius" ? radiusKm : null}
        userLocation={userLocation}
        distanceOrigin={radiusCenter || userLocation}
        onChangeUserLocation={(lat, lng) => {
          setUserLocation({ lat, lng });
          if (areaMode === "radius") {
            setRadiusCenter({ lat, lng, label: "ตำแหน่งของคุณ" });
          }
        }}
        pickCenterMode={pickCenterMode}
        onPickRadiusCenter={handlePickRadiusCenter}
      />

      {/* Top Floating Header & Filter Controls (Shifts right on desktop when left drawer is open, like Google Maps) */}
      <div
        className={`pointer-events-none fixed right-0 top-0 z-[1000] p-3 transition-all duration-300 ease-out sm:p-4 ${
          selectedPin && !drawerCollapsed
            ? "left-0 sm:left-[428px] md:left-[448px]"
            : "left-0"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-2.5">
          {/* Top Bar: Brand + Quick Area Mode + Owner/Admin Actions */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur-md">
            {/* Brand + Pin Counter */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleSelectCountry}
                className="flex items-center gap-2 text-left"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-amber-50 p-0.5 shadow-sm ring-1 ring-amber-200/70">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.png"
                    alt="Thai Pin Home"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/wordmark.png"
                    alt="Thai Pin Home"
                    className="-my-1.5 h-10 w-auto object-contain sm:h-12"
                  />
                  <div className="mt-1 text-[11px] font-medium text-slate-500">
                    พบ{" "}
                    <span className="font-bold text-emerald-600">
                      {filteredPins.length}
                    </span>{" "}
                    หมุดที่พัก
                  </div>
                </div>
              </button>
            </div>

            {/* Area Mode Tabs (Desktop & Mobile) */}
            <div className="order-3 flex w-full flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 lg:order-2 lg:w-auto lg:border-t-0 lg:pt-0">
              <button
                type="button"
                onClick={handleSelectCountry}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  areaMode === "country"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                ทั้งประเทศ
              </button>

              {/* Radius Quick Buttons: 10 / 20 / 30 / 50 km */}
              {RADIUS_OPTIONS_KM.map((km) => {
                const active = areaMode === "radius" && radiusKm === km;
                return (
                  <button
                    key={km}
                    type="button"
                    onClick={() => requestGpsRadius(km)}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {km} กม.
                  </button>
                );
              })}

              {/* Province Dropdown */}
              <select
                aria-label="เลือกจังหวัด"
                value={areaMode === "province" ? selectedProvince : ""}
                onChange={(e) => {
                  if (e.target.value) handleSelectProvince(e.target.value);
                }}
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold outline-none transition ${
                  areaMode === "province"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                    : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <option value="" disabled>
                  เลือกจังหวัด (77)...
                </option>
                {THAI_PROVINCES.map((p) => (
                  <option key={p.name} value={p.name}>
                    จ.{p.name}
                  </option>
                ))}
              </select>

              {/* Toggle Extra Filters Button */}
              <button
                type="button"
                onClick={() => setShowMobileFilters((v) => !v)}
                className={`ml-auto flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition lg:ml-1 ${
                  showMobileFilters ||
                  categoryFilter !== "all" ||
                  priceFilter !== "all"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                ตัวกรอง / ค้นหาจุด
              </button>
            </div>

            {/* Right Action Buttons (Guest / Owner / Admin) */}
            <div className="order-2 flex items-center gap-1.5 lg:order-3">
              {user?.role === "admin" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span className="hidden sm:inline">ตรวจสลิป (Admin)</span>
                </Link>
              )}

              {user && (
                <Link
                  href="/owner/pins"
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  <FolderKanban className="h-4 w-4 text-slate-600" />
                  <span className="hidden sm:inline">หมุดของฉัน</span>
                </Link>
              )}

              <Link
                href={user ? "/owner/new" : "/auth?next=/owner/new"}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700"
              >
                <Plus className="h-4 w-4" />
                ปักหมุดที่พัก
              </Link>

              {user ? (
                <button
                  type="button"
                  onClick={() => signOut()}
                  title={`ออกจากระบบ (${user.email})`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  href="/auth"
                  className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">เข้าสู่ระบบ</span>
                </Link>
              )}
            </div>
          </div>

          {/* Expandable Secondary Bar: Category, Price Range, GPS & Place Search */}
          {showMobileFilters && (
            <div className="pointer-events-auto rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-lg backdrop-blur-md">
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                {/* Category Select */}
                <div className="md:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    ประเภทที่พัก
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(
                        e.target.value as PropertyCategory | "all"
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-emerald-600"
                  >
                    <option value="all">ทุกประเภทที่พัก</option>
                    {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Price Range Select */}
                <div className="md:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    ช่วงราคา
                  </label>
                  <select
                    value={priceFilter}
                    onChange={(e) =>
                      setPriceFilter(e.target.value as PriceRangeKey)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-emerald-600"
                  >
                    <option value="all">ทุกราคา</option>
                    <option value="under_3500">ไม่เกิน 3,500 บาท</option>
                    <option value="3500_6000">3,500 - 6,000 บาท</option>
                    <option value="6000_10000">6,000 - 10,000 บาท</option>
                    <option value="over_10000">มากกว่า 10,000 บาท</option>
                  </select>
                </div>

                {/* Search University / Area to center radius */}
                <div className="relative md:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                    ค้นหาย่าน / มหาวิทยาลัย เพื่อวัดรัศมีรอบจุดนั้น
                  </label>
                  <form onSubmit={handleSearchPlace} className="flex gap-1.5">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={placeQuery}
                        onChange={(e) => setPlaceQuery(e.target.value)}
                        placeholder="เช่น ม.เชียงใหม่, ห้วยขวาง, บางแสน..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-8 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                      />
                      {placeQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setPlaceQuery("");
                            setPlaceResults([]);
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={searchingPlace}
                      className="flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Search className="h-3.5 w-3.5" />
                      {searchingPlace ? "..." : "ค้นหา"}
                    </button>
                    <button
                      type="button"
                      onClick={forceLocateMe}
                      disabled={gpsLoading}
                      title="ดึงตำแหน่ง GPS รอบตัวฉัน"
                      className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
                      <span className="hidden sm:inline">
                        {gpsLoading ? "กำลังหา..." : "รอบตัวฉัน"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickCenterMode((v) => !v)}
                      title="จิ้มบนแผนที่เพื่อเลือกจุดศูนย์กลางรัศมี"
                      className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                        pickCenterMode
                          ? "border-amber-500 bg-amber-500 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">จิ้มจุดเอง</span>
                    </button>
                  </form>

                  {/* Nominatim Search Dropdown Results */}
                  {placeResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                      {placeResults.map((item) => (
                        <button
                          key={item.place_id}
                          type="button"
                          onClick={() => handleSelectPlaceResult(item)}
                          className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-blue-50"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span className="line-clamp-2">{item.display_name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Active Radius Status Pill */}
          {(areaMode === "radius" && radiusCenter) || pickCenterMode ? (
            <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 self-start rounded-full border border-blue-200 bg-blue-50/95 px-3.5 py-1.5 text-xs font-medium text-blue-900 shadow-sm backdrop-blur-md">
              {pickCenterMode ? (
                <span>
                  โหมดเลือกจุดศูนย์กลาง: แตะตรงไหนก็ได้บนแผนที่เพื่อวัดรัศมี{" "}
                  {radiusKm} กม.
                </span>
              ) : (
                <span>
                  รัศมี <strong>{radiusKm} กม.</strong> รอบ{" "}
                  <strong>{radiusCenter?.label}</strong> (ลากจุดสีน้ำเงินบนแมปเพื่อย้ายได้)
                </span>
              )}
              <div className="flex items-center gap-1.5">
                {!pickCenterMode && (
                  <button
                    type="button"
                    onClick={() => setPickCenterMode(true)}
                    className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                  >
                    ย้ายจุด
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSelectCountry}
                  className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  ล้างรัศมี
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Floating Toast Notification */}
      {statusToast && (
        <div className="fixed bottom-20 left-1/2 z-[1150] -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md">
          {statusToast}
        </div>
      )}

      {/* Quick Floating GPS Locate Button (Bottom Right above Leaflet zoom) */}
      <button
        type="button"
        onClick={forceLocateMe}
        disabled={gpsLoading}
        title="ค้นหาหอพักรอบตัวฉัน"
        className="fixed bottom-24 right-3 z-[950] flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-blue-600 shadow-md transition hover:bg-blue-50"
      >
        <LocateFixed className={`h-5 w-5 ${gpsLoading ? "animate-spin" : ""}`} />
      </button>

      {/* Google Maps-style Left Side Panel when User clicks a Pin */}
      <PinDetailModal
        pin={selectedPin}
        distanceKm={selectedPinDistance}
        collapsed={drawerCollapsed}
        onToggleCollapse={() => setDrawerCollapsed((v) => !v)}
        onClose={() => {
          setSelectedPin(null);
          setDrawerCollapsed(false);
        }}
        onFocusMap={(pin) =>
          setViewportCmd((prev) => ({
            lat: pin.lat,
            lng: pin.lng,
            zoom: 15,
            seq: prev.seq + 1,
          }))
        }
      />
    </main>
  );
}
