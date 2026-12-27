import { searchPlaceInThailand, THAI_PROVINCES } from "./geo";

const CODE_ALPHABET = "23456789CFGHJMPQRVWX";
const SEPARATOR = "+";
const SEPARATOR_POSITION = 8;
const PADDING_CHARACTER = "0";
const ENCODING_BASE = CODE_ALPHABET.length; // 20
const LATITUDE_MAX = 90;
const LONGITUDE_MAX = 180;
const MAX_DIGIT_COUNT = 15;
const PAIR_CODE_LENGTH = 10;
const PAIR_PRECISION = Math.pow(ENCODING_BASE, 3); // 8000
const PAIR_RESOLUTIONS = [20.0, 1.0, 0.05, 0.0025, 0.000125];
const GRID_COLUMNS = 4;
const GRID_ROWS = 5;

export interface DecodedPlusCode {
  lat: number;
  lng: number;
  fullCode: string;
}

function isValidOlc(code: string): boolean {
  if (!code || typeof code !== "string") return false;
  const upper = code.toUpperCase();
  const sepIdx = upper.indexOf(SEPARATOR);
  if (sepIdx === -1) return false;
  if (sepIdx !== upper.lastIndexOf(SEPARATOR)) return false;
  if (upper.length === 1) return false;
  if (sepIdx > SEPARATOR_POSITION || sepIdx % 2 === 1) return false;

  if (upper.includes(PADDING_CHARACTER)) {
    if (sepIdx < SEPARATOR_POSITION) return false;
    const padMatch = upper.match(/0+/g);
    if (!padMatch || padMatch.length > 1) return false;
    const padStart = upper.indexOf(PADDING_CHARACTER);
    if (padStart === 0 || padStart % 2 === 1) return false;
    if (upper.length > sepIdx + 1) return false;
  }

  if (upper.length - sepIdx - 1 === 1) return false;

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    if (ch !== SEPARATOR && ch !== PADDING_CHARACTER && !CODE_ALPHABET.includes(ch)) {
      return false;
    }
  }
  return true;
}

function isShortOlc(code: string): boolean {
  if (!isValidOlc(code)) return false;
  const sepIdx = code.indexOf(SEPARATOR);
  return sepIdx >= 0 && sepIdx < SEPARATOR_POSITION;
}

function isFullOlc(code: string): boolean {
  if (!isValidOlc(code)) return false;
  if (isShortOlc(code)) return false;
  const upper = code.toUpperCase();
  const firstLat = CODE_ALPHABET.indexOf(upper[0]) * ENCODING_BASE;
  if (firstLat >= LATITUDE_MAX * 2) return false;
  if (upper.length > 1) {
    const firstLng = CODE_ALPHABET.indexOf(upper[1]) * ENCODING_BASE;
    if (firstLng >= LONGITUDE_MAX * 2) return false;
  }
  return true;
}

function encodeOlc(latitude: number, longitude: number, codeLength = 10): string {
  let lat = Math.min(Math.max(latitude, -LATITUDE_MAX), LATITUDE_MAX);
  let lng = longitude;
  while (lng < -LONGITUDE_MAX) lng += 360;
  while (lng >= LONGITUDE_MAX) lng -= 360;

  if (lat === LATITUDE_MAX) {
    lat -= 0.000001;
  }

  let latVal = Math.floor(Math.round((lat + LATITUDE_MAX) * PAIR_PRECISION * Math.pow(GRID_ROWS, 5)));
  let lngVal = Math.floor(Math.round((lng + LONGITUDE_MAX) * PAIR_PRECISION * Math.pow(GRID_COLUMNS, 5)));

  let code = "";
  let currentLat = Math.floor(latVal / Math.pow(GRID_ROWS, 5));
  let currentLng = Math.floor(lngVal / Math.pow(GRID_COLUMNS, 5));

  for (let i = 0; i < 5; i++) {
    const latDigit = currentLat % ENCODING_BASE;
    const lngDigit = currentLng % ENCODING_BASE;
    code = CODE_ALPHABET[latDigit] + CODE_ALPHABET[lngDigit] + code;
    currentLat = Math.floor(currentLat / ENCODING_BASE);
    currentLng = Math.floor(currentLng / ENCODING_BASE);
  }

  code = code.slice(0, SEPARATOR_POSITION) + SEPARATOR + code.slice(SEPARATOR_POSITION);
  return code.slice(0, Math.min(codeLength + 1, code.length));
}

function decodeFullOlc(code: string): DecodedPlusCode {
  const clean = code.toUpperCase().replace(SEPARATOR, "").replace(/0/g, "");
  let normalLat = -LATITUDE_MAX * PAIR_PRECISION;
  let normalLng = -LONGITUDE_MAX * PAIR_PRECISION;
  let extraPrecision = 0;

  const pairLen = Math.min(clean.length, PAIR_CODE_LENGTH);
  let pv = PAIR_PRECISION;
  for (let i = 0; i < pairLen; i += 2) {
    pv /= ENCODING_BASE;
    const latVal = CODE_ALPHABET.indexOf(clean[i]);
    const lngVal = CODE_ALPHABET.indexOf(clean[i + 1]);
    normalLat += latVal * pv * (i === 0 ? 1 : 1);
    normalLng += lngVal * pv;
  }

  // Recompute cleanly using PAIR_RESOLUTIONS
  let latLo = -LATITUDE_MAX;
  let lngLo = -LONGITUDE_MAX;
  let latSpan = 400.0;
  let lngSpan = 400.0;

  for (let i = 0; i < pairLen; i += 2) {
    const res = PAIR_RESOLUTIONS[i / 2];
    latLo += CODE_ALPHABET.indexOf(clean[i]) * res;
    lngLo += CODE_ALPHABET.indexOf(clean[i + 1]) * res;
    latSpan = res;
    lngSpan = res;
  }

  if (clean.length > PAIR_CODE_LENGTH) {
    const gridLen = Math.min(clean.length, MAX_DIGIT_COUNT);
    for (let i = PAIR_CODE_LENGTH; i < gridLen; i++) {
      const d = CODE_ALPHABET.indexOf(clean[i]);
      const row = Math.floor(d / GRID_COLUMNS);
      const col = d % GRID_COLUMNS;
      latSpan /= GRID_ROWS;
      lngSpan /= GRID_COLUMNS;
      latLo += row * latSpan;
      lngLo += col * lngSpan;
      extraPrecision++;
    }
  }

  void normalLat;
  void normalLng;
  void extraPrecision;

  return {
    lat: latLo + latSpan / 2,
    lng: lngLo + lngSpan / 2,
    fullCode: code.toUpperCase(),
  };
}

function recoverNearestOlc(
  shortCode: string,
  refLat: number,
  refLng: number
): string {
  const upper = shortCode.toUpperCase();
  if (isFullOlc(upper)) return upper;
  if (!isShortOlc(upper)) {
    throw new Error("รูปแบบ Plus Code ไม่ถูกต้อง");
  }

  const paddingLength = SEPARATOR_POSITION - upper.indexOf(SEPARATOR);
  const resolution = Math.pow(ENCODING_BASE, 2 - paddingLength / 2);
  const halfResolution = resolution / 2.0;

  const refCode = encodeOlc(refLat, refLng, 10);
  const fullCandidate = refCode.slice(0, paddingLength) + upper;
  const decoded = decodeFullOlc(fullCandidate);

  let lat = decoded.lat;
  let lng = decoded.lng;

  if (refLat + halfResolution < lat && lat - resolution >= -LATITUDE_MAX) {
    lat -= resolution;
  } else if (refLat - halfResolution > lat && lat + resolution <= LATITUDE_MAX) {
    lat += resolution;
  }

  if (refLng + halfResolution < lng) {
    lng -= resolution;
  } else if (refLng - halfResolution > lng) {
    lng += resolution;
  }

  return encodeOlc(lat, lng, fullCandidate.length - 1);
}

/**
 * Extracts a Plus Code token from user input, e.g.
 * "7WJP+GF ตำบลแสนสุข อำเภอเมืองชลบุรี ชลบุรี" -> { code: "7WJP+GF", locality: "ตำบลแสนสุข อำเภอเมืองชลบุรี ชลบุรี" }
 */
export function extractPlusCode(input: string): {
  code: string;
  locality: string;
} | null {
  const tokens = input.trim().split(/\s+/);
  for (let i = 0; i < tokens.length; i++) {
    const cleaned = tokens[i].replace(/[,;()]/g, "");
    if (cleaned.includes(SEPARATOR) && isValidOlc(cleaned)) {
      const locality = tokens
        .filter((_, idx) => idx !== i)
        .join(" ")
        .trim();
      return { code: cleaned.toUpperCase(), locality };
    }
  }
  return null;
}

/**
 * Resolves a full or short Google Maps Plus Code (with Thai locality) to coordinates.
 */
export async function resolvePlusCodeInThailand(
  input: string,
  fallbackRef?: { lat: number; lng: number }
): Promise<DecodedPlusCode | null> {
  const extracted = extractPlusCode(input);
  if (!extracted) return null;

  const { code, locality } = extracted;
  if (isFullOlc(code)) {
    return decodeFullOlc(code);
  }

  let refLat = fallbackRef?.lat ?? 13.7563;
  let refLng = fallbackRef?.lng ?? 100.5018;

  if (locality) {
    // 1. Try full locality query via Nominatim
    let results = await searchPlaceInThailand(locality);

    // 2. If Nominatim didn't match full Thai subdistrict string, try stripping prefixes or matching province
    if (results.length === 0) {
      const simplified = locality
        .replace(/ตำบล|แขวง|อำเภอ|เขต|จังหวัด/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (simplified && simplified !== locality) {
        results = await searchPlaceInThailand(simplified);
      }
    }

    if (results.length > 0) {
      refLat = parseFloat(results[0].lat);
      refLng = parseFloat(results[0].lon);
    } else {
      // 3. Fallback to matching any of the 77 Thai provinces in the locality string
      const matchedProvince = THAI_PROVINCES.find((p) =>
        locality.includes(p.name)
      );
      if (matchedProvince) {
        refLat = matchedProvince.lat;
        refLng = matchedProvince.lng;
      }
    }
  }

  const fullCode = recoverNearestOlc(code, refLat, refLng);
  return decodeFullOlc(fullCode);
}
