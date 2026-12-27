export interface ProvinceInfo {
  name: string;
  lat: number;
  lng: number;
}

export const THAILAND_OVERVIEW = {
  lat: 13.5,
  lng: 101.0,
  zoom: 6,
};

export const RADIUS_OPTIONS_KM = [10, 20, 30, 50] as const;

export const THAI_PROVINCES: ProvinceInfo[] = [
  { name: "กรุงเทพมหานคร", lat: 13.7563, lng: 100.5018 },
  { name: "กระบี่", lat: 8.0863, lng: 98.9063 },
  { name: "กาญจนบุรี", lat: 14.0228, lng: 99.5328 },
  { name: "กาฬสินธุ์", lat: 16.4314, lng: 103.5059 },
  { name: "กำแพงเพชร", lat: 16.4828, lng: 99.5227 },
  { name: "ขอนแก่น", lat: 16.4322, lng: 102.8236 },
  { name: "จันทบุรี", lat: 12.6114, lng: 102.1039 },
  { name: "ฉะเชิงเทรา", lat: 13.6904, lng: 101.078 },
  { name: "ชลบุรี", lat: 13.3611, lng: 100.9847 },
  { name: "ชัยนาท", lat: 15.1852, lng: 100.1251 },
  { name: "ชัยภูมิ", lat: 15.8068, lng: 102.0315 },
  { name: "ชุมพร", lat: 10.493, lng: 99.18 },
  { name: "เชียงราย", lat: 19.9105, lng: 99.8406 },
  { name: "เชียงใหม่", lat: 18.7883, lng: 98.9853 },
  { name: "ตรัง", lat: 7.5594, lng: 99.6114 },
  { name: "ตราด", lat: 12.2428, lng: 102.5175 },
  { name: "ตาก", lat: 16.884, lng: 99.1258 },
  { name: "นครนายก", lat: 14.2069, lng: 101.2131 },
  { name: "นครปฐม", lat: 13.8199, lng: 100.0622 },
  { name: "นครพนม", lat: 17.392, lng: 104.7695 },
  { name: "นครราชสีมา", lat: 14.9799, lng: 102.0978 },
  { name: "นครศรีธรรมราช", lat: 8.4304, lng: 99.9631 },
  { name: "นครสวรรค์", lat: 15.703, lng: 100.1372 },
  { name: "นนทบุรี", lat: 13.8591, lng: 100.5217 },
  { name: "นราธิวาส", lat: 6.4255, lng: 101.8253 },
  { name: "น่าน", lat: 18.7756, lng: 100.773 },
  { name: "บึงกาฬ", lat: 18.3609, lng: 103.6464 },
  { name: "บุรีรัมย์", lat: 14.993, lng: 103.1029 },
  { name: "ปทุมธานี", lat: 14.0208, lng: 100.525 },
  { name: "ประจวบคีรีขันธ์", lat: 11.8124, lng: 99.7973 },
  { name: "ปราจีนบุรี", lat: 14.0509, lng: 101.3728 },
  { name: "ปัตตานี", lat: 6.8695, lng: 101.2501 },
  { name: "พระนครศรีอยุธยา", lat: 14.3532, lng: 100.5684 },
  { name: "พะเยา", lat: 19.1665, lng: 99.9019 },
  { name: "พังงา", lat: 8.4501, lng: 98.5255 },
  { name: "พัทลุง", lat: 7.6167, lng: 100.074 },
  { name: "พิจิตร", lat: 16.4429, lng: 100.3488 },
  { name: "พิษณุโลก", lat: 16.8211, lng: 100.2659 },
  { name: "เพชรบุรี", lat: 13.1119, lng: 99.9397 },
  { name: "เพชรบูรณ์", lat: 16.419, lng: 101.1591 },
  { name: "แพร่", lat: 18.1446, lng: 100.1403 },
  { name: "ภูเก็ต", lat: 7.8804, lng: 98.3923 },
  { name: "มหาสารคาม", lat: 16.1851, lng: 103.3026 },
  { name: "มุกดาหาร", lat: 16.5424, lng: 104.7209 },
  { name: "แม่ฮ่องสอน", lat: 19.302, lng: 97.9654 },
  { name: "ยโสธร", lat: 15.7926, lng: 104.1453 },
  { name: "ยะลา", lat: 6.5411, lng: 101.2804 },
  { name: "ร้อยเอ็ด", lat: 16.0538, lng: 103.652 },
  { name: "ระนอง", lat: 9.9529, lng: 98.6085 },
  { name: "ระยอง", lat: 12.6814, lng: 101.2816 },
  { name: "ราชบุรี", lat: 13.5283, lng: 99.8134 },
  { name: "ลพบุรี", lat: 14.7995, lng: 100.6534 },
  { name: "ลำปาง", lat: 18.2888, lng: 99.4909 },
  { name: "ลำพูน", lat: 18.5745, lng: 99.0087 },
  { name: "เลย", lat: 17.486, lng: 101.7223 },
  { name: "ศรีสะเกษ", lat: 15.1186, lng: 104.322 },
  { name: "สกลนคร", lat: 17.1546, lng: 104.1348 },
  { name: "สงขลา", lat: 7.1898, lng: 100.5954 },
  { name: "สตูล", lat: 6.6238, lng: 100.0674 },
  { name: "สมุทรปราการ", lat: 13.5991, lng: 100.5998 },
  { name: "สมุทรสงคราม", lat: 13.4098, lng: 100.0023 },
  { name: "สมุทรสาคร", lat: 13.5475, lng: 100.2744 },
  { name: "สระแก้ว", lat: 13.824, lng: 102.0646 },
  { name: "สระบุรี", lat: 14.5289, lng: 100.9101 },
  { name: "สิงห์บุรี", lat: 14.8936, lng: 100.3967 },
  { name: "สุโขทัย", lat: 17.0078, lng: 99.8265 },
  { name: "สุพรรณบุรี", lat: 14.4745, lng: 100.1177 },
  { name: "สุราษฎร์ธานี", lat: 9.1382, lng: 99.3217 },
  { name: "สุรินทร์", lat: 14.8829, lng: 103.4937 },
  { name: "หนองคาย", lat: 17.8783, lng: 102.7413 },
  { name: "หนองบัวลำภู", lat: 17.2041, lng: 102.4407 },
  { name: "อ่างทอง", lat: 14.5896, lng: 100.4551 },
  { name: "อำนาจเจริญ", lat: 15.8657, lng: 104.6258 },
  { name: "อุดรธานี", lat: 17.4156, lng: 102.7872 },
  { name: "อุตรดิตถ์", lat: 17.6201, lng: 100.0993 },
  { name: "อุทัยธานี", lat: 15.3835, lng: 100.0246 },
  { name: "อุบลราชธานี", lat: 15.2448, lng: 104.8473 },
];

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findNearestProvince(lat: number, lng: number): string {
  let best = THAI_PROVINCES[0].name;
  let minDist = Infinity;
  for (const p of THAI_PROVINCES) {
    const d = haversineDistanceKm(lat, lng, p.lat, p.lng);
    if (d < minDist) {
      minDist = d;
      best = p.name;
    }
  }
  return best;
}

/**
 * Parses Decimal Degrees (e.g. "13.28169, 100.93297") or
 * DMS (e.g. `13°16'54.1"N 100°55'58.7"E`) into `{ lat, lng }`.
 */
export function parseCoordinatesInput(
  input: string
): { lat: number; lng: number } | null {
  const trimmed = input
    .trim()
    .replace(/[’′]/g, "'")
    .replace(/[”″]/g, '"');

  // 1. Decimal degrees: "13.28169, 100.93297" or "13.28169 100.93297"
  const decMatch = trimmed.match(
    /^(-?\d{1,2}\.\d+)\s*[,\s]\s*(-?\d{1,3}\.\d+)$/
  );
  if (decMatch) {
    const lat = parseFloat(decMatch[1]);
    const lng = parseFloat(decMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  // 2. DMS: 13°16'54.1"N 100°55'58.7"E (or DDM without seconds)
  const dmsRegex =
    /(\d{1,3})\s*°\s*(\d{1,2}(?:\.\d+)?)\s*'(?:\s*(\d{1,2}(?:\.\d+)?)\s*"?)?\s*([NSEW])/gi;
  const matches = Array.from(trimmed.matchAll(dmsRegex));
  if (matches.length === 2) {
    let lat: number | null = null;
    let lng: number | null = null;

    for (const m of matches) {
      const deg = parseFloat(m[1]);
      const min = parseFloat(m[2]);
      const sec = m[3] ? parseFloat(m[3]) : 0;
      const dir = m[4].toUpperCase();
      let decimal = deg + min / 60 + sec / 3600;
      if (dir === "S" || dir === "W") decimal = -decimal;

      if (dir === "N" || dir === "S") lat = decimal;
      if (dir === "E" || dir === "W") lng = decimal;
    }

    if (
      lat !== null &&
      lng !== null &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return { lat, lng };
    }
  }

  return null;
}

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export async function searchPlaceInThailand(
  query: string
): Promise<NominatimResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`, {
      headers: {
        Accept: "application/json",
      },
    });
    if (res.ok) {
      const data = (await res.json()) as NominatimResult[];
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    }
  } catch {
    // fallback below
  }

  // Fallback: match any Thai province mentioned in the query
  const matched = THAI_PROVINCES.filter((p) => trimmed.includes(p.name));
  return matched.map((p, idx) => ({
    place_id: 900000 + idx,
    display_name: `จังหวัด${p.name}, ประเทศไทย`,
    lat: String(p.lat),
    lon: String(p.lng),
  }));
}
