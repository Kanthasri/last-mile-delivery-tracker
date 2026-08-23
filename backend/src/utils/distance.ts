/**
 * Distance and Geocoding Utility Functions
 * Uses the Haversine formula to compute great-circle distance between two points on a sphere.
 */

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface BoundingBox {
  latMin: number;
  latMax: number;
  lngMin: number;
  lngMax: number;
}

/**
 * Calculates Great-Circle distance in kilometers between two lat/lng points using Haversine formula
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  // Return rounded to 2 decimal places
  return Math.round(distance * 100) / 100;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Checks if a coordinate is within a bounding box
 */
export function isPointInBoundingBox(
  lat: number,
  lng: number,
  box: BoundingBox
): boolean {
  return (
    lat >= box.latMin &&
    lat <= box.latMax &&
    lng >= box.lngMin &&
    lng <= box.lngMax
  );
}

/**
 * Estimates delivery travel time in minutes assuming average city speed
 */
export function estimateTravelTimeMinutes(
  distanceKm: number,
  avgSpeedKmh = 25
): number {
  if (distanceKm <= 0) return 10;
  const hours = distanceKm / avgSpeedKmh;
  const minutes = Math.ceil(hours * 60) + 15; // 15 min buffer for pickup/drop handoff
  return minutes;
}
