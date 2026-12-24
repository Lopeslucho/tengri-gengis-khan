import { geoConicEquidistant } from 'd3-geo';

export const MAP_W = 1600;
export const MAP_H = 960;

/**
 * Conic Equidistant projection framing Eurasia from the Black Sea / Caucasus
 * across Central Asia & Mongolia to Manchuria and the Yellow Sea.
 */
export const eurasiaProjection = geoConicEquidistant()
  .rotate([-82, 0])
  .center([0, 42])
  .parallels([28, 52])
  .scale(1180)
  .translate([MAP_W * 0.505, MAP_H * 0.495]);

export function projectLonLat(lon: number, lat: number): [number, number] {
  const pt = eurasiaProjection([lon, lat]);
  return pt ? [Math.round(pt[0]), Math.round(pt[1])] : [MAP_W / 2, MAP_H / 2];
}
