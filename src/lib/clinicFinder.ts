// Search logic for the free-testing finder. Pure functions, unit-tested in
// tests/clinicFinder.test.ts. Data files are built by scripts/update_clinics.py.

/** [name, address, city, state, zip, phone, lat, lon] */
export type Clinic = [string, string, string, string, string, string, number, number];
export type Found = { clinic: Clinic; miles: number };

/** Distance in miles between two points (haversine). */
export function milesBetween(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** A valid 5-digit ZIP code from what the visitor typed, or null. */
export function normalizeZip(input: string): string | null {
  const m = /^\s*(\d{5})(?:-\d{4})?\s*$/.exec(input);
  return m ? m[1] : null;
}

/** Ids of the 1x1 degree tiles that cover a circle of `miles` around a point. */
export function tilesAround(lat: number, lon: number, miles: number): string[] {
  const dLat = miles / 69;
  const dLon = miles / (69 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const out: string[] = [];
  for (let y = Math.floor(lat - dLat); y <= Math.floor(lat + dLat); y++) {
    for (let x = Math.floor(lon - dLon); x <= Math.floor(lon + dLon); x++) out.push(`${y}_${x}`);
  }
  return out;
}

/** The nearest clinics within `maxMiles`, closest first. */
export function nearest(lat: number, lon: number, clinics: Clinic[], maxMiles: number, limit = 10): Found[] {
  return clinics
    .map((clinic) => ({ clinic, miles: milesBetween(lat, lon, clinic[6], clinic[7]) }))
    .filter((f) => f.miles <= maxMiles)
    .sort((a, b) => a.miles - b.miles)
    .slice(0, limit);
}

/** Search radii in miles, tried in order until enough results are found. */
export const RADII = [25, 50, 100];
export const ENOUGH = 5;
