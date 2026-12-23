// Aircraft over Älmhult, served by the game server over HTTP (GET /planes). The server asks a
// free ADS-B feed (planeFeeds.ts) for every player together, only while someone is playing and as
// seldom as its day's share asks, so the number of external requests doesn't grow with the players.
// Clients move each plane on from its last position by its speed and track (dead reckoning).
//
// Compiled straight into the server too (server/src/protocol.velt): keep it plain types.

/** HTTP path on the game server (same host and port as the WebSocket). */
export const PLANES_PATH = '/planes';
/** Asked with this it isn't somebody playing: the server fetches nothing for it (pnpm release --check). */
export const PLANES_LOOK = '?look=1';

/** One aircraft. Positions are WGS84, heights metres above sea level, speeds metres/second. */
export type Plane = {
    id: string;          // ICAO 24-bit address, hex
    call: string;        // callsign ("SAS1234"), "" unknown
    type: string;        // ICAO type ("A320"), "" unknown
    cat: string;         // ADS-B emitter category ("A3" large, "A1" light, "A7" helicopter...), "" unknown
    lat: number;
    lon: number;
    alt: number;         // geometric altitude, m
    gs: number;          // ground speed, m/s
    trk: number;         // track over ground, degrees clockwise from north
    vs: number;          // vertical speed, m/s (+ climbing)
    at: number;          // when the position was valid, epoch ms (server clock)
    route?: PlaneRoute;  // from the callsign (adsbdb), when known
};

/** Where a flight is going, looked up once per callsign. Routes in the database can be stale:
 *  clients check that the plane is anywhere near the way from `from` to `to` before trusting it. */
export type PlaneRoute = {
    airline: string;     // "SAS", "" unknown
    from: string;        // IATA code ("ARN"), or ICAO when there is no IATA code
    fromCity: string;    // "Stockholm"
    fromLat: number;
    fromLon: number;
    to: string;
    toCity: string;
    toLat: number;
    toLon: number;
};

export type PlaneSky = {
    source: string;      // 'live', 'none' (nothing asked yet), 'refused' (the feed says we have asked enough), 'spent' (our own day's share is) or 'failed'
    now: number;         // server clock when sent, epoch ms
    updated: number;     // when the list was last fetched
    since: number;       // when it last went from live to not (server clock), 0 while live or not asked yet
    note: string;        // human-readable status
    planes: Plane[];
};
