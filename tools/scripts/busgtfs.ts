// GTFS (static) -> the town's bus timetable (packages/protocol/src/buses.ts). Pure: no network,
// no files; `pnpm buses` (buses.ts) does the I/O. Tested in busgtfs.test.ts.
//
// What it keeps: bus trips that call at a stop inside the town area (town/grid.json plus MARGIN),
// each cut to the part of its shape inside that box, with its calls there, plus a call where it
// enters or leaves the box (times interpolated along the shape). Shapes are simplified to SIMPLIFY m.
import { inflateRawSync } from 'node:zlib';
import { lonLatToWorld, type GridOrigin } from '../../packages/protocol/src/sweref.ts';
import type { BusRoute, BusShape, BusStop, BusTimetable, BusTrip } from '../../packages/protocol/src/buses.ts';

export const MARGIN = 150;          // m around the tile area: buses appear a little before the edge
/** Stops (GTFS ids) whose bus stands this many metres along its way from the feed's point (negative: back): where the
 *  feed's point is in a side road's mouth, so the bus, its door and the pole by it would stand in the mouth. The
 *  client's stopPlace test says when a stop between the towns needs it. */
export const STOP_ALONG: Record<string, number> = {
    '9022007065126002': -8,   // Svanaboda B (line 149, on Hallandsvägen): a road joins from the north right at it
    '9022007065100001': -8,   // Långaskog A (line 148, on Ljungbyvägen): a road joins right at it
    '9022007065096001': 6,    // Länshult A (line 148, on Ljungbyvägen): a road joins just behind it
    '9022007065098001': -8,   // Pjätteryd A (line 148): before the bend into the village
    '9022007065093002': -8,   // Boastads vägskäl B (line 148, on Ljungbyvägen): at the junction it is named after
    '9022007065007001': 8,    // Kåraböke A (line 130, on the old road by Bråthult): a road joins just behind it
    '9022007065032002': 3,    // Karsemålavägen B (line 130, on riksväg 120): a road joins behind it
    '9022007065034001': 3,    // Häradsmåla A (line 130, on riksväg 120): a road joins behind it
    '9022007065037001': 8,    // Torbjörnahult A (line 130, on riksväg 120): a road joins just behind it
    '9022007065037002': 8,    // Torbjörnahult B (line 130, on riksväg 120): a road joins just behind it
    '9022007065040001': 3,    // Sänneshult vägskäl A (line 130, on riksväg 120): at the junction it is named after
    '9022007065041002': 5,    // Agnshult B (line 130, on riksväg 120): a road joins behind it
    '9022007065047002': 10,   // Högadal B (line 130, on riksväg 120): a road joins right at it
    '9022007065048001': 3,    // Nybygden A (line 130, on riksväg 120): a road joins behind it
};
export const SIMPLIFY = 0.4;        // m, Douglas–Peucker tolerance for shapes

// ---------- zip ----------

/** The files of a zip archive (stored or deflated, no zip64), by name. */
export function unzip(buf: Buffer, want?: (name: string) => boolean): Map<string, Buffer> {
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('not a zip file');
    const count = buf.readUInt16LE(eocd + 10);
    let p = buf.readUInt32LE(eocd + 16);
    const out = new Map<string, Buffer>();
    for (let k = 0; k < count; k++) {
        if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad zip central directory');
        const method = buf.readUInt16LE(p + 10);
        const csize = buf.readUInt32LE(p + 20);
        const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
        const local = buf.readUInt32LE(p + 42);
        const name = buf.toString('utf8', p + 46, p + 46 + nlen);
        p += 46 + nlen + xlen + clen;
        if (want && !want(name)) continue;
        const lnlen = buf.readUInt16LE(local + 26), lxlen = buf.readUInt16LE(local + 28);
        const data = buf.subarray(local + 30 + lnlen + lxlen, local + 30 + lnlen + lxlen + csize);
        if (method === 0) out.set(name, Buffer.from(data));
        else if (method === 8) out.set(name, inflateRawSync(data));
        else throw new Error(`zip: ${name} uses unsupported method ${method}`);
    }
    return out;
}

// ---------- csv ----------

/** RFC 4180 CSV with a header row -> records. Strips a UTF-8 BOM. */
export function parseCsv(text: string): Record<string, string>[] {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    const rows: string[][] = [];
    let row: string[] = [], field = '', q = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (q) {
            if (ch === '"') {
                if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
            } else field += ch;
        } else if (ch === '"') q = true;
        else if (ch === ',') { row.push(field); field = ''; }
        else if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && text[i + 1] === '\n') i++;
            row.push(field); field = '';
            if (row.length > 1 || row[0] !== '') rows.push(row);
            row = [];
        } else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    const head = rows.shift() ?? [];
    return rows.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ''])));
}

/** "HH:MM:SS" (hours may pass 24) -> seconds. */
export function secs(t: string): number {
    const [h, m, s] = t.split(':').map(Number);
    return h * 3600 + m * 60 + (s || 0);
}

// ---------- geometry ----------

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const inBox = (b: Box, x: number, z: number) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

/** Douglas–Peucker over indices; returns the kept indices (first and last always). */
export function simplify(xs: number[], zs: number[], tol: number): number[] {
    const n = xs.length;
    if (n <= 2) return [...Array(n).keys()];
    const keep = new Uint8Array(n);
    keep[0] = keep[n - 1] = 1;
    const stack: [number, number][] = [[0, n - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!;
        const dx = xs[b] - xs[a], dz = zs[b] - zs[a], L2 = dx * dx + dz * dz;
        let worst = -1, wd = tol;
        for (let i = a + 1; i < b; i++) {
            let t = L2 > 0 ? ((xs[i] - xs[a]) * dx + (zs[i] - zs[a]) * dz) / L2 : 0;
            t = Math.max(0, Math.min(1, t));
            const d = Math.hypot(xs[i] - (xs[a] + t * dx), zs[i] - (zs[a] + t * dz));
            if (d > wd) { wd = d; worst = i; }
        }
        if (worst >= 0) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
    }
    const out: number[] = [];
    for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
    return out;
}

/** Piecewise-linear lookup: y at x in sorted xs (clamped). */
function interp(xs: number[], ys: number[], x: number): number {
    if (x <= xs[0]) return ys[0];
    const n = xs.length;
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
    const t = xs[hi] === xs[lo] ? 0 : (x - xs[lo]) / (xs[hi] - xs[lo]);
    return ys[lo] + t * (ys[hi] - ys[lo]);
}

/** A shape cut to the box: simplified world points, and feed distance <-> world distance. */
type Clip = { pts: number[]; feed: number[]; world: number[]; f0: number; f1: number };

function clipShape(raw: { lat: number; lon: number; d: number }[], origin: GridOrigin, kept: (x: number, z: number) => boolean): Clip | null {
    const xs: number[] = [], zs: number[] = [], fd: number[] = [];
    let acc = 0;
    for (let i = 0; i < raw.length; i++) {
        const [x, z] = lonLatToWorld(origin, raw[i].lon, raw[i].lat);
        if (i > 0) acc += Math.hypot(x - xs[i - 1], z - zs[i - 1]);
        xs.push(x); zs.push(z);
        // feed distance when given and increasing, else our own (both metres in Samtrafiken feeds)
        fd.push(Number.isFinite(raw[i].d) && raw[i].d >= (fd[i - 1] ?? 0) && (i === 0 || raw[i].d > 0) ? raw[i].d : acc);
    }
    let i0 = -1, i1 = -1;
    for (let i = 0; i < xs.length; i++) if (kept(xs[i]!, zs[i]!)) { if (i0 < 0) i0 = i; i1 = i; }
    if (i0 < 0) return null;
    const sx = xs.slice(i0, i1 + 1), sz = zs.slice(i0, i1 + 1), sf = fd.slice(i0, i1 + 1);
    const keep = simplify(sx, sz, SIMPLIFY);
    const pts: number[] = [], feed: number[] = [], world: number[] = [];
    let w = 0;
    for (let k = 0; k < keep.length; k++) {
        const i = keep[k];
        if (k > 0) w += Math.hypot(sx[i] - sx[keep[k - 1]], sz[i] - sz[keep[k - 1]]);
        pts.push(Math.round(sx[i] * 10) / 10, Math.round(sz[i] * 10) / 10);
        feed.push(sf[i]); world.push(w);
    }
    return { pts, feed, world, f0: sf[0], f1: sf[sf.length - 1] };
}

/** Nearest feed distance on the original shape to a point, at or after `from`. */
function project(raw: { x: number; z: number; d: number }[], x: number, z: number, from: number): number {
    let best = Infinity, bd = from;
    for (let i = 1; i < raw.length; i++) {
        const a = raw[i - 1], b = raw[i];
        if (b.d < from) continue;
        const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2)) : 0;
        const d = Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz));
        if (d < best - 0.01) { best = d; bd = Math.max(from, a.d + t * (b.d - a.d)); }
    }
    return bd;
}

// ---------- calendar ----------

const ymd = (d: Date) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
const parseYmd = (s: string) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));

/** Dates "YYYYMMDD" each service runs on, from calendar.txt and calendar_dates.txt. */
export function serviceDates(calendar: Record<string, string>[], exceptions: Record<string, string>[]): Map<string, Set<string>> {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const out = new Map<string, Set<string>>();
    const get = (id: string) => { let s = out.get(id); if (!s) out.set(id, s = new Set()); return s; };
    for (const c of calendar) {
        const s = get(c.service_id);
        if (!c.start_date || !c.end_date) continue;
        for (let d = parseYmd(c.start_date), end = parseYmd(c.end_date); d <= end; d = new Date(d.getTime() + 86400000)) {
            if (c[days[d.getUTCDay()]] === '1') s.add(ymd(d));
        }
    }
    for (const e of exceptions) {
        const s = get(e.service_id);
        if (e.exception_type === '1') s.add(e.date); else if (e.exception_type === '2') s.delete(e.date);
    }
    return out;
}

// ---------- build ----------

export const POLE_MATCH = 25;      // m: a map sign this close to a GTFS stop is that stop's sign

function nearestPole(poles: BuildOptions['poles'], x: number, z: number): number[] {
    let best: number[] = [], bd = POLE_MATCH;
    for (const q of poles ?? []) {
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < bd) { bd = d; best = [q.x, q.z, q.a]; }
    }
    return best;
}

export type GtfsFiles = {
    feedInfo?: string; stops: string; routes: string; trips: string; stopTimes: string;
    shapes: string; calendar?: string; calendarDates?: string;
};

export type BuildOptions = {
    origin: GridOrigin;
    area: Box;                 // world box of the tile area (MARGIN is added)
    keep?: (x: number, z: number) => boolean;   // what of the box is kept (not given: all of it)
    stopAt?: (x: number, z: number) => boolean; // where it may stop (not given: wherever it is kept)
    today: string;             // "YYYYMMDD": dates before it are dropped
    built?: string;
    poles?: { x: number; z: number; a: number }[];   // the map's bus stop signs (tile props)
};

const isBus = (t: string) => { const n = Number(t); return n === 3 || (n >= 700 && n < 800 && n !== 715); };

export function buildTimetable(g: GtfsFiles, o: BuildOptions): BusTimetable {
    const box: Box = { minX: o.area.minX - MARGIN, maxX: o.area.maxX + MARGIN, minZ: o.area.minZ - MARGIN, maxZ: o.area.maxZ + MARGIN };
    const kept = (x: number, z: number) => inBox(box, x, z) && (!o.keep || o.keep(x, z));

    // stops inside the box
    const stopRows = parseCsv(g.stops);
    const stopRow = new Map(stopRows.map((r) => [r.stop_id, r]));
    const near = new Map<string, { row: Record<string, string>; x: number; z: number }>();
    for (const s of stopRows) {
        if (s.location_type && s.location_type !== '0') continue;
        const [x, z] = lonLatToWorld(o.origin, Number(s.stop_lon), Number(s.stop_lat));
        if (kept(x, z) && (!o.stopAt || o.stopAt(x, z))) near.set(s.stop_id, { row: s, x, z });
    }

    const routes = new Map(parseCsv(g.routes).filter((r) => isBus(r.route_type)).map((r) => [r.route_id, r]));
    const trips = new Map(parseCsv(g.trips).filter((t) => routes.has(t.route_id)).map((t) => [t.trip_id, t]));

    // stop times of trips that call inside the box
    type ST = { stop: string; arr: number; dep: number; seq: number; d: number; pick: string; drop: string; head: string };
    const byTrip = new Map<string, ST[]>();
    for (const r of parseCsv(g.stopTimes)) {
        if (!trips.has(r.trip_id)) continue;
        let l = byTrip.get(r.trip_id);
        if (!l) byTrip.set(r.trip_id, l = []);
        const arr = r.arrival_time ? secs(r.arrival_time) : NaN, dep = r.departure_time ? secs(r.departure_time) : NaN;
        l.push({ stop: r.stop_id, arr: Number.isNaN(arr) ? dep : arr, dep: Number.isNaN(dep) ? arr : dep, seq: Number(r.stop_sequence),
            d: r.shape_dist_traveled === '' ? NaN : Number(r.shape_dist_traveled), pick: r.pickup_type, drop: r.drop_off_type, head: r.stop_headsign ?? '' });
    }
    for (const [id, l] of byTrip) {
        if (!l.some((s) => near.has(s.stop))) { byTrip.delete(id); continue; }
        l.sort((a, b) => a.seq - b.seq);
    }

    // their shapes
    const needShapes = new Set<string>();
    for (const id of byTrip.keys()) { const sh = trips.get(id)!.shape_id; if (sh) needShapes.add(sh); }
    const rawShapes = new Map<string, { lat: number; lon: number; d: number; seq: number }[]>();
    for (const r of parseCsv(g.shapes)) {
        if (!needShapes.has(r.shape_id)) continue;
        let l = rawShapes.get(r.shape_id);
        if (!l) rawShapes.set(r.shape_id, l = []);
        l.push({ lat: Number(r.shape_pt_lat), lon: Number(r.shape_pt_lon), d: r.shape_dist_traveled === '' ? NaN : Number(r.shape_dist_traveled), seq: Number(r.shape_pt_sequence) });
    }

    const clips = new Map<string, { clip: Clip; full: { x: number; z: number; d: number }[] } | null>();
    const clipOf = (shapeId: string) => {
        if (!clips.has(shapeId)) {
            const raw = rawShapes.get(shapeId);
            if (!raw) { clips.set(shapeId, null); return null; }
            raw.sort((a, b) => a.seq - b.seq);
            const clip = clipShape(raw, o.origin, kept);
            if (!clip) { clips.set(shapeId, null); return null; }
            // the whole shape in world coordinates with feed distances, for projecting stops
            const full: { x: number; z: number; d: number }[] = [];
            let acc = 0;
            for (let i = 0; i < raw.length; i++) {
                const [x, z] = lonLatToWorld(o.origin, raw[i].lon, raw[i].lat);
                if (i > 0) acc += Math.hypot(x - full[i - 1].x, z - full[i - 1].z);
                const d = Number.isFinite(raw[i].d) && raw[i].d >= (full[i - 1]?.d ?? 0) && (i === 0 || raw[i].d > 0) ? raw[i].d : acc;
                full.push({ x, z, d });
            }
            clips.set(shapeId, { clip, full });
        }
        return clips.get(shapeId)!;
    };

    // calendar
    const sdates = serviceDates(parseCsv(g.calendar ?? ''), parseCsv(g.calendarDates ?? ''));

    const outRoutes: BusRoute[] = [], routeIdx = new Map<string, number>();
    const outStops: BusStop[] = [], stopIdx = new Map<string, number>();
    const outShapes: BusShape[] = [], shapeIdx = new Map<string, number>();
    const svcIdx = new Map<string, number>(), svcList: string[] = [];
    const outTrips: BusTrip[] = [];

    for (const [tripId, sts] of byTrip) {
        const t = trips.get(tripId)!;
        const c = t.shape_id ? clipOf(t.shape_id) : null;
        if (!c) continue;
        const dates = sdates.get(t.service_id);
        if (!dates || ![...dates].some((d) => d >= o.today)) continue;
        const { clip, full } = c;

        // a feed distance for every stop time (given, or projected onto the shape)
        let from = full[0].d;
        for (const s of sts) {
            if (!Number.isFinite(s.d)) {
                const st = stopRow.get(s.stop);
                if (st) {
                    const [x, z] = lonLatToWorld(o.origin, Number(st.stop_lon), Number(st.stop_lat));
                    s.d = project(full, x, z, from);
                } else s.d = from;
            }
            from = s.d;
        }
        for (const s of sts) s.d += STOP_ALONG[s.stop] ?? 0;
        const ds = sts.map((s) => s.d), arrs = sts.map((s) => s.arr), deps = sts.map((s) => s.dep);
        const timeAt = (d: number) => {
            // between two stops: leave the earlier at its departure, reach the next at its arrival
            if (d <= ds[0]) return deps[0];
            for (let i = 1; i < ds.length; i++) {
                if (d <= ds[i]) {
                    const span = ds[i] - ds[i - 1];
                    const f = span > 0 ? (d - ds[i - 1]) / span : 1;
                    return deps[i - 1] + f * (arrs[i] - deps[i - 1]);
                }
            }
            return arrs[arrs.length - 1];
        };
        const a = Math.max(clip.f0, ds[0]), b = Math.min(clip.f1, ds[ds.length - 1]);
        if (b <= a) continue;
        const w = (d: number) => Math.round(interp(clip.feed, clip.world, d) * 10) / 10;

        const calls: number[] = [];
        const hs: string[] = [];
        const inside = sts.filter((s) => near.has(s.stop) && s.d >= a - 1 && s.d <= b + 1 && !(s.pick === '1' && s.drop === '1'));
        if (!inside.length) continue;
        if (inside[0].d > a + 1) { const tt = Math.round(timeAt(a)); calls.push(-1, tt, tt, w(a)); hs.push(''); }
        for (const s of inside) {
            let si = stopIdx.get(s.stop);
            if (si == null) {
                const n = near.get(s.stop)!;
                si = outStops.length; stopIdx.set(s.stop, si);
                outStops.push({ id: s.stop, name: n.row.stop_name, code: n.row.platform_code ?? '', x: Math.round(n.x * 10) / 10, z: Math.round(n.z * 10) / 10, deps: 0, pole: nearestPole(o.poles, n.x, n.z) });
            }
            calls.push(si, s.arr, s.dep, w(s.d));
            hs.push(s.head);
        }
        const last = inside[inside.length - 1];
        if (last.d < b - 1) { const tt = Math.round(timeAt(b)); calls.push(-1, tt, tt, w(b)); hs.push(''); }

        let ri = routeIdx.get(t.route_id);
        if (ri == null) {
            const r = routes.get(t.route_id)!;
            ri = outRoutes.length; routeIdx.set(t.route_id, ri);
            const short = r.route_short_name || r.route_long_name || '?';
            outRoutes.push({ id: r.route_id, short, town: /^\d$/.test(short) });
        }
        let shi = shapeIdx.get(t.shape_id);
        if (shi == null) { shi = outShapes.length; shapeIdx.set(t.shape_id, shi); outShapes.push({ pts: clip.pts }); }
        let svi = svcIdx.get(t.service_id);
        if (svi == null) { svi = svcList.length; svcIdx.set(t.service_id, svi); svcList.push(t.service_id); }
        const head = t.trip_headsign || inside[0].head || (stopRow.get(sts[sts.length - 1].stop)?.stop_name ?? '');
        outTrips.push({ id: tripId, r: ri, svc: svi, head, sh: shi, start: sts[0].dep, c: calls, hs: hs.map((h) => (h === head ? '' : h)) });
    }

    // dates, from today on
    const allDates = new Set<string>();
    for (const id of svcList) for (const d of sdates.get(id) ?? []) if (d >= o.today) allDates.add(d);
    const dates = [...allDates].sort();
    const dateIdx = new Map(dates.map((d, i) => [d, i]));
    const services = svcList.map((id) => [...(sdates.get(id) ?? [])].filter((d) => dateIdx.has(d)).map((d) => dateIdx.get(d)!).sort((x, y) => x - y));

    // departures per stop on a normal weekday: the next Tuesday–Thursday with the most trips
    let best = -1, bestN = -1;
    for (const d of dates.slice(0, 21)) {
        const wd = parseYmd(d).getUTCDay();
        if (wd < 2 || wd > 4) continue;
        const di = dateIdx.get(d)!;
        const n = outTrips.filter((t) => services[t.svc].includes(di)).length;
        if (n > bestN) { bestN = n; best = di; }
    }
    if (best >= 0) for (const t of outTrips) {
        if (!services[t.svc].includes(best)) continue;
        for (let i = 0; i < t.c.length; i += 4) if (t.c[i] >= 0) outStops[t.c[i]].deps++;
    }

    outTrips.sort((x, y) => x.start - y.start || (x.id < y.id ? -1 : 1));
    const fi = g.feedInfo ? parseCsv(g.feedInfo)[0] : undefined;
    return {
        feed: fi ? `${fi.feed_id} ${fi.feed_version}`.trim() : 'gtfs',
        built: o.built ?? new Date().toISOString(),
        origin: { e: o.origin.e, n: o.origin.n },
        dates, services, routes: outRoutes, stops: outStops, shapes: outShapes, trips: outTrips,
    };
}

/**
 * The timetable without its one-off runs: trips whose service runs on fewer than `minDays` days (a
 * rail replacement bus on one Saturday), and the stops, lines and services only they used. For the
 * towns of the region, whose stops such a bus would otherwise get a sign for all year.
 */
export function withoutOneOffs(tt: BusTimetable, minDays: number): BusTimetable {
    const trips = tt.trips.filter((t) => tt.services[t.svc].length >= minDays);
    const keep = <T>(list: T[], used: Set<number>) => { const idx = new Map<number, number>(); const out: T[] = []; list.forEach((x, i) => { if (used.has(i)) { idx.set(i, out.length); out.push(x); } }); return { out, idx }; };
    const stops = keep(tt.stops, new Set(trips.flatMap((t) => t.c.filter((v, i) => i % 4 === 0 && v >= 0))));
    const routes = keep(tt.routes, new Set(trips.map((t) => t.r)));
    const svcs = keep(tt.services, new Set(trips.map((t) => t.svc)));
    return {
        ...tt, stops: stops.out, routes: routes.out, services: svcs.out,
        trips: trips.map((t) => ({ ...t, r: routes.idx.get(t.r)!, svc: svcs.idx.get(t.svc)!, c: t.c.map((v, i) => (i % 4 === 0 && v >= 0 ? stops.idx.get(v)! : v)) })),
    };
}
