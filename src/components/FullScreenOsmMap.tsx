"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { PropertyPin } from "@/types";
import { haversineDistanceKm } from "@/lib/geo";

export interface MapViewportCommand {
  lat: number;
  lng: number;
  zoom: number;
  seq: number;
}

interface FullScreenOsmMapProps {
  pins: PropertyPin[];
  selectedPinId: string | null;
  onSelectPin: (pin: PropertyPin) => void;
  viewportCommand: MapViewportCommand;
  radiusCenter: { lat: number; lng: number } | null;
  radiusKm: number | null;
  userLocation: { lat: number; lng: number } | null;
  distanceOrigin: { lat: number; lng: number } | null;
  onChangeUserLocation?: (lat: number, lng: number) => void;
  pickCenterMode: boolean;
  onPickRadiusCenter: (lat: number, lng: number) => void;
}

function createStandardPinIcon(isActive: boolean): L.DivIcon {
  const fill = isActive ? "#059669" : "#e11d48";
  const ring = isActive ? "#ffffff" : "#ffe4e6";
  const html = `
    <div class="custom-pin-svg">
      <svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M17 43C17 43 32 27.6 32 16.5C32 8.21573 25.2843 1.5 17 1.5C8.71573 1.5 2 8.21573 2 16.5C2 27.6 17 43 17 43Z" fill="${fill}" stroke="#ffffff" stroke-width="2.5"/>
        <circle cx="17" cy="16.5" r="5.5" fill="${ring}"/>
      </svg>
    </div>
  `;
  return L.divIcon({
    html,
    className: `custom-pin-icon ${isActive ? "custom-pin-active" : ""}`,
    iconSize: [34, 44],
    iconAnchor: [17, 43],
  });
}

function createCenterDotIcon(): L.DivIcon {
  const html = `
    <div style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(37,99,235,0.25);"></span>
      <span style="position:relative;width:13px;height:13px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></span>
    </div>
  `;
  return L.divIcon({
    html,
    className: "custom-pin-icon",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function createYellowPersonIcon(): L.DivIcon {
  const html = `
    <div style="position:relative;width:44px;height:48px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;">
      <span style="position:absolute;bottom:2px;width:26px;height:10px;border-radius:9999px;background:rgba(234,179,8,0.45);box-shadow:0 0 0 4px rgba(250,204,21,0.25);"></span>
      <svg width="34" height="42" viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:relative;filter:drop-shadow(0 3px 5px rgba(15,23,42,0.38));">
        <circle cx="18" cy="9.5" r="6" fill="#FACC15" stroke="#FFFFFF" stroke-width="2.5"/>
        <path d="M9.5 22.5C9.5 18.634 12.634 15.5 16.5 15.5H19.5C23.366 15.5 26.5 18.634 26.5 22.5V29.5H23V39.5C23 40.6046 22.1046 41.5 21 41.5H15C13.8954 41.5 13 40.6046 13 39.5V29.5H9.5V22.5Z" fill="#EAB308" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
    </div>
  `;
  return L.divIcon({
    html,
    className: "custom-pin-icon",
    iconSize: [44, 48],
    iconAnchor: [22, 44],
  });
}

export default function FullScreenOsmMap({
  pins,
  selectedPinId,
  onSelectPin,
  viewportCommand,
  radiusCenter,
  radiusKm,
  userLocation,
  distanceOrigin,
  onChangeUserLocation,
  pickCenterMode,
  onPickRadiusCenter,
}: FullScreenOsmMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.LayerGroup | null>(null);
  const userLocationLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const pickModeRef = useRef(pickCenterMode);
  const onPickRef = useRef(onPickRadiusCenter);
  const onUserLocChangeRef = useRef(onChangeUserLocation);

  pickModeRef.current = pickCenterMode;
  onPickRef.current = onPickRadiusCenter;
  onUserLocChangeRef.current = onChangeUserLocation;

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [viewportCommand.lat, viewportCommand.lng],
      zoom: viewportCommand.zoom,
      zoomControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: "bottomright" }).addTo(map);

    const radiusGroup = L.layerGroup().addTo(map);
    const routeGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);
    const userLocGroup = L.layerGroup().addTo(map);

    radiusLayerRef.current = radiusGroup;
    routeLayerRef.current = routeGroup;
    markersLayerRef.current = markersGroup;
    userLocationLayerRef.current = userLocGroup;
    mapRef.current = map;

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (pickModeRef.current) {
        onPickRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      radiusLayerRef.current = null;
      routeLayerRef.current = null;
      userLocationLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Respond to viewport flyTo commands
  useEffect(() => {
    const map = mapRef.current;
    if (!map || viewportCommand.seq === 0) return;
    map.flyTo([viewportCommand.lat, viewportCommand.lng], viewportCommand.zoom, {
      duration: 0.85,
    });
  }, [viewportCommand]);

  // Render pins as standard pin icons
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    pins.forEach((pin) => {
      const isSelected = pin.id === selectedPinId;
      const marker = L.marker([pin.lat, pin.lng], {
        icon: createStandardPinIcon(isSelected),
        zIndexOffset: isSelected ? 1000 : 0,
      });
      marker.on("click", () => {
        onSelectPin(pin);
      });
      marker.addTo(group);
    });
  }, [pins, selectedPinId, onSelectPin]);

  // Render radius circle and draggable center dot
  useEffect(() => {
    const group = radiusLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (radiusCenter && radiusKm && radiusKm > 0) {
      L.circle([radiusCenter.lat, radiusCenter.lng], {
        radius: radiusKm * 1000,
        color: "#2563eb",
        weight: 2,
        dashArray: "6 6",
        fillColor: "#3b82f6",
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(group);

      const centerMarker = L.marker([radiusCenter.lat, radiusCenter.lng], {
        icon: createCenterDotIcon(),
        draggable: true,
        title: "ลากเพื่อย้ายจุดศูนย์กลางค้นหาได้",
      });

      centerMarker.on("dragend", () => {
        const pos = centerMarker.getLatLng();
        onPickRef.current(pos.lat, pos.lng);
      });

      centerMarker.addTo(group);
    }
  }, [radiusCenter, radiusKm]);

  // Render yellow person marker for user's current GPS location
  useEffect(() => {
    const group = userLocationLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (userLocation) {
      const meMarker = L.marker([userLocation.lat, userLocation.lng], {
        icon: createYellowPersonIcon(),
        draggable: true,
        zIndexOffset: 2000,
        title: "ตำแหน่งของคุณในตอนนี้ (ลากเพื่อย้ายได้)",
      });
      meMarker.bindTooltip("คุณอยู่ที่นี่", {
        direction: "top",
        offset: [0, -40],
      });
      meMarker.on("dragend", () => {
        const pos = meMarker.getLatLng();
        onUserLocChangeRef.current?.(pos.lat, pos.lng);
      });
      meMarker.addTo(group);
    }
  }, [userLocation]);

  // Draw distance line / road route from user origin to selected pin
  useEffect(() => {
    const group = routeLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (!selectedPinId || !distanceOrigin) return;
    const targetPin = pins.find((p) => p.id === selectedPinId);
    if (!targetPin) return;

    const straightKm = haversineDistanceKm(
      distanceOrigin.lat,
      distanceOrigin.lng,
      targetPin.lat,
      targetPin.lng
    );

    const drawLineWithBadge = (
      coords: [number, number][],
      labelHtml: string,
      isDashed: boolean
    ) => {
      group.clearLayers();

      // White outer casing for crisp visibility on OSM
      L.polyline(coords, {
        color: "#ffffff",
        weight: 7,
        opacity: 0.9,
        interactive: false,
      }).addTo(group);

      // Primary route line
      L.polyline(coords, {
        color: "#0f766e",
        weight: 4,
        opacity: 0.95,
        dashArray: isDashed ? "8 8" : undefined,
        interactive: false,
      }).addTo(group);

      const midIdx = Math.floor(coords.length / 2);
      const midPoint = coords[midIdx] || [
        (distanceOrigin.lat + targetPin.lat) / 2,
        (distanceOrigin.lng + targetPin.lng) / 2,
      ];

      const badgeIcon = L.divIcon({
        html: `<div style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;background:#0f766e;color:#ffffff;padding:4px 10px;border-radius:9999px;font-size:12px;font-weight:700;border:2px solid #ffffff;box-shadow:0 4px 10px rgba(15,23,42,0.28);transform:translate(-50%,-50%);">${labelHtml}</div>`,
        className: "custom-pin-icon",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      L.marker(midPoint, {
        icon: badgeIcon,
        interactive: false,
        zIndexOffset: 1500,
      }).addTo(group);
    };

    // Show immediate straight-line distance while OSRM road route loads
    drawLineWithBadge(
      [
        [distanceOrigin.lat, distanceOrigin.lng],
        [targetPin.lat, targetPin.lng],
      ],
      `ห่าง ${straightKm.toFixed(1)} กม.`,
      true
    );

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    fetch(
      `https://router.project-osrm.org/route/v1/driving/${distanceOrigin.lng},${distanceOrigin.lat};${targetPin.lng},${targetPin.lat}?overview=full&geometries=geojson`,
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        clearTimeout(timer);
        if (cancelled || !data?.routes?.[0]) return;
        const route = data.routes[0];
        const coords: [number, number][] = route.geometry.coordinates.map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );
        const roadKm = route.distance / 1000;
        const mins = Math.max(1, Math.round(route.duration / 60));
        drawLineWithBadge(
          coords,
          `🚗 ${roadKm.toFixed(1)} กม. (${mins} นาที)`,
          false
        );
      })
      .catch(() => {
        clearTimeout(timer);
      });

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [selectedPinId, pins, distanceOrigin]);

  return (
    <div
      ref={containerRef}
      className={`h-full w-full ${
        pickCenterMode ? "cursor-crosshair" : "cursor-grab"
      }`}
    />
  );
}
