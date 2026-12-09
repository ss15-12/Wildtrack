import { MapPoint } from '../../core/models/sightings';
import { groupByLocation, markerRadius, roundCoordinate, wrapLongitude } from './map-utils';

function point(overrides: Partial<MapPoint>): MapPoint {
  return {
    id: 1, speciesId: 1, speciesName: 'Test', iucnStatus: 'LC', latitude: 10, longitude: 20, precisionKm: 10,
    observedOn: '2026-01-01', locationName: 'Somewhere', animalCount: 1, source: 'demo', status: 'approved',
    ...overrides,
  };
}

describe('map utils', () => {
  it('groups sightings with identical coordinates into one location', () => {
    const locations = groupByLocation([
      point({ id: 1 }),
      point({ id: 2, iucnStatus: 'CR', precisionKm: 50 }),
      point({ id: 3, latitude: -5 }),
    ]);
    expect(locations.length).toBe(2);
    expect(locations[0].points.map((p) => p.id)).toEqual([1, 2]);
    expect(locations[0].mostAtRisk).toBe('CR');     // colour follows the most threatened species
    expect(locations[0].precisionKm).toBe(50);      // and the coarsest precision
  });

  it('grows markers slowly and caps them', () => {
    expect(markerRadius(1)).toBe(9);
    expect(markerRadius(4)).toBe(12);
    expect(markerRadius(1000)).toBe(22);
  });

  it('rounds and wraps coordinates', () => {
    expect(roundCoordinate(-35.77129)).toBe(-35.771);
    expect(wrapLongitude(190)).toBe(-170);
    expect(wrapLongitude(-200)).toBe(160);
    expect(wrapLongitude(45)).toBe(45);
  });
});