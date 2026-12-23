// Buses in Älmhult (Länstrafiken Kronoberg), from Trafiklab's GTFS Regional feed "krono".
//
// - The timetable (stops, routes, the part of each route's shape inside the town, the trips and
//   the days they run) is a compact snapshot in town/buses.json, made by `pnpm buses` from the
//   static GTFS feed (tools/scripts/buses.ts). Every client reads the same file.
// - Live GPS positions come from the game server over HTTP (GET /buses): it polls the GTFS-RT
//   VehiclePositions feed and passes on the buses near the town. Clients turn a position into a
//   delay along the trip's shape (every client the same way), so all players see the same bus at
//   the same place, like the trains.
//
// BusVehicle / BusUpdate / BusLive are compiled into the server too (server/src/protocol.velt):
// keep them to types Velt understands.

/** HTTP path on the game server (same host and port as the WebSocket). */
export const BUSES_PATH = '/buses';

/** A bus stop (one GTFS stop point, e.g. "Älmhult station" platform C). World coordinates. */
export type BusStop = {
    id: string;          // GTFS stop_id
    name: string;
    code: string;        // platform letter ("A", "B", ...), "" if none
    x: number;
    z: number;
    deps: number;        // departures on a normal weekday (for shelters / boards)
    pole: number[];      // the OSM bus stop sign it belongs to: [x, z, angle], [] if the map has none
};

export type BusRoute = {
    id: string;          // GTFS route_id
    short: string;       // line number shown on the bus: "1", "123", ...
    town: boolean;       // stadsbuss (line 1-9): a shorter bus
    len?: number;        // how long it is (m), where it is no bus (the refuse truck)
    dwell?: number;      // it stands at least so long (s) at a stop: none, as buses do
};

/**
 * The way a bus takes through the town, as world points: [x0, z0, x1, z1, ...]. It follows the GTFS
 * shape but runs on the roads, in the lane, bent as a bus turns (tools/scripts/busroads.ts).
 */
export type BusShape = {
    pts: number[];
    /** where it is driven tail first (the refuse truck in a blind street): from and to, metres along it, two numbers a stretch. The way folds at both. */
    back?: number[];
};

/**
 * One run of a bus, cut to the town. `c` is flat, four numbers per call:
 * [stop index (-1 where the bus enters or leaves the town), arrival s, departure s, metres along
 * the shape]. Times are seconds after midnight of the service day (Swedish time; may pass 24 h).
 */
export type BusTrip = {
    id: string;          // GTFS trip_id (matches the realtime feed while the feed version holds)
    r: number;           // route index
    svc: number;         // service index (which days)
    head: string;        // headsign: where it is going
    sh: number;          // shape index
    start: number;       // departure from the first stop of the whole trip (s), as GTFS-RT start_time
    c: number[];
    hs: string[];        // headsign at each call (GTFS stop_headsign; "" = `head`)
    tp?: number[];       // a line between the towns' trip (bus-lines/): the calls whose times are GTFS timepoints; the others' are estimates
};

export type BusTimetable = {
    feed: string;        // e.g. "SE-krono 2026-12-08"
    op?: string;         // the operator whose live feed it follows (BUS_OPERATORS): none is krono
    built: string;       // ISO time of `pnpm buses`
    origin: { e: number; n: number }; // grid origin (SWEREF 99 TM) the world coordinates are relative to
    dates: string[];     // service dates "YYYYMMDD"
    services: number[][]; // per service: indices into `dates` on which it runs
    routes: BusRoute[];
    stops: BusStop[];
    shapes: BusShape[];
    trips: BusTrip[];
    away?: number[];     // stops of another town (indices into `stops`), where a line between the towns is laid over this one (buses/line.ts)
    between?: number[];  // a line between the towns' file (bus-lines/): its stops in no town, out on the roads between them
};

/** One bus as the realtime feed saw it. */
export type BusVehicle = {
    trip: string;        // GTFS trip_id
    route: string;       // GTFS route_id
    start: string;       // trip start time "HH:MM:SS" (service day)
    date: string;        // service date "YYYYMMDD"
    vehicle: string;     // vehicle id
    lat: number;
    lon: number;
    bearing: number;     // degrees clockwise from north, -1 unknown
    speed: number;       // m/s, -1 unknown
    t: number;           // when the position was measured, epoch ms
    // the trip's fix before this one (pt 0: none): a client eases from the delay it gave to the new one, from `t` on,
    // so a bus catches up or falls back instead of jumping, the same on every page with this reply (packages/buses/src/plan.ts)
    plat?: number;
    plon?: number;
    pt?: number;
};

/**
 * A delay prediction from the TripUpdates feed, for a trip of town/buses.json: at its first stop
 * in town (`stop` set: `time` or `delay` there), else for the trip as a whole (`stop` "").
 * Used while the bus is still outside the town, where its GPS position says nothing about it.
 */
export type BusUpdate = {
    trip: string;
    stop: string;        // GTFS stop_id, "" for the whole trip
    time: number;        // predicted arrival (else departure) at `stop`, epoch ms; 0 unknown
    delay: number;       // seconds late (negative: early); used when time is 0
    canceled: boolean;
    // the trip's prediction before this one, and when the server took in the new one (pat 0: none), to ease between
    ptime?: number;
    pdelay?: number;
    pat?: number;
};

export type BusLive = {
    source: string;      // 'live' (Trafiklab GTFS-RT) or 'timetable' (no key / feed down: schedule only)
    now: number;         // server clock when sent (epoch ms): clients sync to it
    updated: number;     // when the positions were last fetched
    note: string;        // human-readable status
    vehicles: BusVehicle[];
    updates: BusUpdate[];
};

/** How much room the cars before it take where bus `trip` of `date` stands at `crossing`, closed since `warn` (ms): so many metres
 *  farther back, and so many ms later off. The server's to say, once for each (packages/buses room.ts). */
export type QueueRoom = { trip: string; date: string; crossing: string; warn: number; back: number; after: number };
