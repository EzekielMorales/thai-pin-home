import { NextRequest, NextResponse } from "next/server";

interface GeocodeItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface PhotonFeature {
  properties: {
    osm_id?: number;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
  };
  geometry: {
    coordinates: [number, number]; // [lng, lat]
  };
}

async function queryPhoton(q: string): Promise<GeocodeItem[]> {
  try {
    const url = `https://photon.komoot.io/api/?limit=6&lat=13.7563&lon=100.5018&q=${encodeURIComponent(
      q
    )}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { features?: PhotonFeature[] };
    const features = (json.features || []).filter(
      (f) => !f.properties.countrycode || f.properties.countrycode === "TH"
    );

    return features.map((f, idx) => {
      const p = f.properties;
      const parts = [
        p.name,
        p.street,
        p.district,
        p.city,
        p.county,
        p.state,
        p.country,
      ].filter(Boolean);
      const uniqueParts = Array.from(new Set(parts));
      return {
        place_id: p.osm_id || 100000 + idx,
        display_name: uniqueParts.join(", ") || q,
        lat: String(f.geometry.coordinates[1]),
        lon: String(f.geometry.coordinates[0]),
      };
    });
  } catch {
    return [];
  }
}

async function queryNominatim(q: string): Promise<GeocodeItem[]> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=th&limit=5&accept-language=th&q=${encodeURIComponent(
      q
    )}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "ThaiPinHome/1.0 (https://thai-pin-home.local)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return [];
    return (await res.json()) as GeocodeItem[];
  } catch {
    return [];
  }
}

async function searchAllProviders(q: string): Promise<GeocodeItem[]> {
  const photonRes = await queryPhoton(q);
  if (photonRes.length > 0) return photonRes;
  return queryNominatim(q);
}

export async function GET(req: NextRequest) {
  const rawQuery = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!rawQuery) {
    return NextResponse.json([]);
  }

  try {
    // 1. Try exact query first
    let results = await searchAllProviders(rawQuery);
    if (results.length > 0) {
      return NextResponse.json(results);
    }

    // 2. Strip Thai house numbers, postal code, and prefixes like ถ. ซอย ต. อ. จ.
    const cleaned = rawQuery
      .replace(/\b\d{5}\b/g, " ")
      .replace(/\b\d+\s*\/\s*\d+\b/g, " ")
      .replace(/^\d+(\s+\d+)*\s+/g, " ")
      .replace(/ตำบล|แขวง|อำเภอ|เขต|จังหวัด|ถนน|ถ\.|ซอย|ซ\.|หมู่ที่|หมู่|ม\./g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned && cleaned !== rawQuery) {
      results = await searchAllProviders(cleaned);
      if (results.length > 0) {
        return NextResponse.json(results);
      }

      // 3. Progressively drop leading tokens (e.g. street -> subdistrict -> district -> province)
      const parts = cleaned.split(" ").filter(Boolean);
      for (let i = 1; i < parts.length; i++) {
        const subQuery = parts.slice(i).join(" ");
        if (subQuery.length < 3) break;
        results = await searchAllProviders(subQuery);
        if (results.length > 0) {
          return NextResponse.json(results);
        }
      }
    }

    return NextResponse.json([]);
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}
