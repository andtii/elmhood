// WGS84 (lat, lon) -> SWEREF 99 TM (EPSG:3006) -> the local world frame (see grid.ts), without
// proj4: Gauss–Krüger forward projection with Lantmäteriet's series (GRS80, central meridian 15°,
// scale 0.9996, false easting 500 000 m). Accurate to well under a millimetre in Sweden.
// The pipeline uses proj4 (tools/pipeline/src/proj.ts); this is for code that cannot, such as the
// client turning live bus GPS positions into world coordinates.

const A = 6378137;                    // GRS80 semi-major axis
const F = 1 / 298.257222101;          // GRS80 flattening
const K0 = 0.9996;
const LON0 = 15 * Math.PI / 180;
const FE = 500000;

const e2 = F * (2 - F);
const n = F / (2 - F);
const aRoof = A / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
const Ac = e2;
const Bc = (5 * e2 ** 2 - e2 ** 3) / 6;
const Cc = (104 * e2 ** 3 - 45 * e2 ** 4) / 120;
const Dc = (1237 * e2 ** 4) / 1260;
const b1 = n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16 + 41 * n ** 4 / 180;
const b2 = 13 * n * n / 48 - 3 * n ** 3 / 5 + 557 * n ** 4 / 1440;
const b3 = 61 * n ** 3 / 240 - 103 * n ** 4 / 140;
const b4 = 49561 * n ** 4 / 161280;

/** WGS84 degrees -> SWEREF 99 TM [easting, northing] in metres. */
export function wgs84ToSweref(lat: number, lon: number): [number, number] {
    const phi = lat * Math.PI / 180;
    const dl = lon * Math.PI / 180 - LON0;
    const s = Math.sin(phi), s2 = s * s;
    const phiStar = phi - s * Math.cos(phi) * (Ac + Bc * s2 + Cc * s2 * s2 + Dc * s2 * s2 * s2);
    const xiP = Math.atan(Math.tan(phiStar) / Math.cos(dl));
    const etaP = Math.atanh(Math.cos(phiStar) * Math.sin(dl));
    const x = K0 * aRoof * (xiP
        + b1 * Math.sin(2 * xiP) * Math.cosh(2 * etaP)
        + b2 * Math.sin(4 * xiP) * Math.cosh(4 * etaP)
        + b3 * Math.sin(6 * xiP) * Math.cosh(6 * etaP)
        + b4 * Math.sin(8 * xiP) * Math.cosh(8 * etaP));
    const y = K0 * aRoof * (etaP
        + b1 * Math.cos(2 * xiP) * Math.sinh(2 * etaP)
        + b2 * Math.cos(4 * xiP) * Math.sinh(4 * etaP)
        + b3 * Math.cos(6 * xiP) * Math.sinh(6 * etaP)
        + b4 * Math.cos(8 * xiP) * Math.sinh(8 * etaP));
    return [y + FE, x];
}

/** Grid origin as in town/grid.json (`origin.e`, `origin.n`). */
export type GridOrigin = { e: number; n: number };

/** WGS84 degrees -> world [x, z] (x = east, z = -north) relative to the grid origin. */
export function lonLatToWorld(origin: GridOrigin, lon: number, lat: number): [number, number] {
    const [e, nn] = wgs84ToSweref(lat, lon);
    return [e - origin.e, -(nn - origin.n)];
}
