import { prisma } from '../config/prisma.js';
import { RouteType } from '@prisma/client';
import { isPointInBoundingBox } from '../utils/distance.js';

export class ZoneService {
  /**
   * Resolves a Zone from either pincode or geographic coordinates
   */
  static async resolveZone(params: {
    pincode?: string;
    lat?: number;
    lng?: number;
  }) {
    const { pincode, lat, lng } = params;

    // 1. Try matching by exact pincode first
    if (pincode && pincode.trim().length > 0) {
      const cleanPincode = pincode.trim();
      const zoneArea = await prisma.zoneArea.findFirst({
        where: {
          pincode: cleanPincode,
          zone: { active: true },
        },
        include: { zone: true },
      });

      if (zoneArea?.zone) {
        return zoneArea.zone;
      }
    }

    // 2. Try matching by coordinates bounding box
    if (lat !== undefined && lng !== undefined) {
      const allActiveAreas = await prisma.zoneArea.findMany({
        where: {
          zone: { active: true },
          latMin: { not: null },
          latMax: { not: null },
          lngMin: { not: null },
          lngMax: { not: null },
        },
        include: { zone: true },
      });

      for (const area of allActiveAreas) {
        if (
          area.latMin !== null &&
          area.latMax !== null &&
          area.lngMin !== null &&
          area.lngMax !== null
        ) {
          const inBox = isPointInBoundingBox(lat, lng, {
            latMin: area.latMin,
            latMax: area.latMax,
            lngMin: area.lngMin,
            lngMax: area.lngMax,
          });

          if (inBox) {
            return area.zone;
          }
        }
      }
    }

    // 3. Fallback: get or create a default General Zone if no zone matches
    let defaultZone = await prisma.zone.findFirst({
      where: { active: true },
    });

    return defaultZone;
  }

  /**
   * Determines whether the delivery route is INTRA_ZONE or INTER_ZONE
   */
  static determineRouteType(
    pickupZoneId?: string | null,
    dropZoneId?: string | null
  ): RouteType {
    if (!pickupZoneId || !dropZoneId) {
      return RouteType.INTRA_ZONE;
    }
    return pickupZoneId === dropZoneId
      ? RouteType.INTRA_ZONE
      : RouteType.INTER_ZONE;
  }
}
