// SWEREF 99 TM (EPSG:3006) <-> WGS84, and the local world frame (see protocol/grid.ts).
import proj4 from 'proj4';
import { readFileSync } from 'node:fs';
import { GRID_FILE } from './paths.ts';

proj4.defs('EPSG:3006', '+proj=utm +zone=33 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs +type=crs');

export function toSweref(lon: number, lat: number): [number, number] {
  return proj4('EPSG:4326', 'EPSG:3006', [lon, lat]) as [number, number];
}

export function fromSweref(e: number, n: number): [number, number] {
  return proj4('EPSG:3006', 'EPSG:4326', [e, n]) as [number, number];
}

export type Grid = {
  name: string;
  crs: 'EPSG:3006';
  origin: { lat: number; lon: number; e: number; n: number; osm: string };
  tileSize: number;
  area: { txMin: number; txMax: number; tyMin: number; tyMax: number };
};

export function loadGrid(): Grid {
  return JSON.parse(readFileSync(GRID_FILE, 'utf8'));
}

/** World frame helpers bound to a grid. Coordinates are rounded to centimetres. */
export function frame(grid: Grid) {
  const { e: E0, n: N0 } = grid.origin;
  const r = (v: number) => Math.round(v * 100) / 100;
  return {
    lonLatToWorld(lon: number, lat: number): [number, number] {
      const [e, n] = toSweref(lon, lat);
      return [r(e - E0), r(-(n - N0))];
    },
    sweToWorld(e: number, n: number): [number, number] {
      return [r(e - E0), r(-(n - N0))];
    },
    worldToSwe(x: number, z: number): [number, number] {
      return [x + E0, -z + N0];
    },
    worldToLonLat(x: number, z: number): [number, number] {
      return fromSweref(x + E0, -z + N0);
    },
  };
}
