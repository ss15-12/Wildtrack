import { IucnStatus } from '../../core/models/iucn';
import { MapPoint } from '../../core/models/sightings';

/**
 * Pure helper functions for the maps: no Leaflet, no Angular, so they are easy to test.
 */

/** OpenStreetMap tiles. Their usage policy requires this attribution to be visible on the map. */
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

/**
 * Zoom 9 shows roughly a region. Locations are only accurate to 10–50 km,
 * so zooming in further would suggest a precision the data doesn't have.
 */
export const MAX_ZOOM = 9;

/** Higher number = more at risk. Used to colour a location by its most threatened species. */
const RISK_RANK: Record<IucnStatus, number> = { EX: 8, EW: 7, CR: 6, EN: 5, VU: 4, NT: 3, LC: 2, DD: 1, NE: 0 };

/** All sightings that share the same generalised coordinates */
export interface MapLocation {
  key: string;
  latitude: number;
  longitude: number;
  points: MapPoint[];             // newest first, as the API sends them
  mostAtRisk: IucnStatus;         // decides the marker colour
  precisionKm: number;            // the coarsest precision among the points
}

/** Many sightings round to the same coordinates, so draw one marker per place, not per sighting. */
export function groupByLocation(points: MapPoint[]): MapLocation[] {
  const groups = new Map<string, MapLocation>();
  for (const p of points) {
    const key = `${p.latitude},${p.longitude}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        key, latitude: p.latitude, longitude: p.longitude, points: [p],
        mostAtRisk: p.iucnStatus, precisionKm: p.precisionKm,
      });
    } else {
      group.points.push(p);
      if (RISK_RANK[p.iucnStatus] > RISK_RANK[group.mostAtRisk]) group.mostAtRisk = p.iucnStatus;
      group.precisionKm = Math.max(group.precisionKm, p.precisionKm);
    }
  }
  return [...groups.values()];
}

/** Marker size grows with the number of sightings, but slowly (square root) and with a cap */
export function markerRadius(count: number): number {
  return Math.min(6 + 3 * Math.sqrt(count), 22);
}

/** Round to 3 decimals (~100 m): plenty for a form field, and the server rounds much further anyway */
export function roundCoordinate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Leaflet can return longitudes beyond ±180 after panning around the world; bring them back into range */
export function wrapLongitude(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}