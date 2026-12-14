// The weather measured beside the roads near Älmhult, from Trafikverket's road weather stations
// (open data, CC0, a free key): what falls just now, the air, and how well tyres grip the road.
// Used for what the weather is now (weather.ts) and for how fast the cars drive in it
// (server/src/road.velt).
//
// The Velt server compiles this file too.

export const TRAFIKVERKET_URL = 'https://api.trafikinfo.trafikverket.se/v2/data.json';

/** Brokhult, 5 km west on road 23, measures grip too; Killeberg, 6 km south, is the spare. */
const STATIONS = ['705', '1115'];
/** Older than this (ms) it isn't what the weather is now. */
export const MEASURED_KEEP = 2700000;

/** What was measured at `at` (epoch ms). */
export type Measured = {
  at: number;
  /** °C */
  airTemperature: number;
  /** mm an hour falling, as water */
  falling: number;
  /** 0..1: how much of it is snow */
  frozen: number;
  /** km (the sensor sees at most 20), -1: not measured */
  visibility: number;
  /** 0..1: about 0.8 on a dry road, 0.3 on ice; -1: not measured */
  grip: number;
};

// Trafikverket's WeatherMeasurepoint 2.1, only what we ask for
type RoadValue = { Value?: number };
type RoadSnowSum = { WaterEquivalent?: RoadValue };
type RoadFall = { RainSum?: RoadValue; SnowSum?: RoadSnowSum };
type RoadSums = { Precipitation?: RoadFall };
type RoadSky = { Precipitation?: string };
type RoadSurface = { Grip?: RoadValue };
type RoadAir = { Temperature?: RoadValue; VisibleDistance?: RoadValue };
type RoadObservation = { Sample?: string; Weather?: RoadSky; Surface?: RoadSurface; Air?: RoadAir; Aggregated5minutes?: RoadSums };
export type RoadPoint = { Id?: string; Observation?: RoadObservation };
type RoadResult = { WeatherMeasurepoint?: RoadPoint[] };
type RoadResponse = { RESULT?: RoadResult[] };
export type RoadReply = { RESPONSE?: RoadResponse };

export function roadQuery(key: string): string {
  const safe = key.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  return `<REQUEST>
  <LOGIN authenticationkey="${safe}"/>
  <QUERY namespace="Road.WeatherInfo" objecttype="WeatherMeasurepoint" schemaversion="2.1">
    <FILTER><IN name="Id" value="${STATIONS.join(',')}"/></FILTER>
    <INCLUDE>Id</INCLUDE>
    <INCLUDE>Observation.Sample</INCLUDE>
    <INCLUDE>Observation.Weather</INCLUDE>
    <INCLUDE>Observation.Surface.Grip</INCLUDE>
    <INCLUDE>Observation.Air</INCLUDE>
    <INCLUDE>Observation.Aggregated5minutes.Precipitation</INCLUDE>
  </QUERY>
</REQUEST>`;
}

/** What one station measures, or null: nothing, or too long ago. */
function pointNow(p: RoadPoint, now: number): Measured | null {
  const o = p.Observation;
  if (o == null) return null;
  const at = Date.parse(o.Sample ?? '');
  if (!(at <= now + 300000 && now - at <= MEASURED_KEEP)) return null;
  const temp = o.Air?.Temperature?.Value;
  if (temp == null) return null;
  const fall = o.Aggregated5minutes?.Precipitation;
  const rain = Math.max(0, fall?.RainSum?.Value ?? 0);
  const snow = Math.max(0, fall?.SnowSum?.WaterEquivalent?.Value ?? 0);
  let falling = (rain + snow) * 12;
  let frozen = rain + snow > 0 ? snow / (rain + snow) : 0;
  // a drizzle the sums are still too small to show
  const word = (o.Weather?.Precipitation ?? 'no').toLowerCase();
  if (falling == 0 && word != 'no' && word != '') {
    falling = 0.1;
    frozen = word.includes('snow') ? 1 : word.includes('sleet') ? 0.5 : 0;
  }
  const sight = o.Air?.VisibleDistance?.Value;
  return {
    at,
    airTemperature: temp,
    falling,
    frozen,
    visibility: sight == null ? -1 : sight / 1000,
    grip: o.Surface?.Grip?.Value ?? -1,
  };
}

/** What is measured now: the first of the stations that does, with the first grip any of them has. */
export function measuredFrom(reply: RoadReply, now: number): Measured | null {
  const results = reply.RESPONSE?.RESULT ?? [];
  const points = results.length > 0 ? results[0].WeatherMeasurepoint ?? [] : [];
  let best: Measured | null = null;
  for (const id of STATIONS) {
    for (const p of points) {
      if (p.Id != id) continue;
      const m = pointNow(p, now);
      if (m == null) continue;
      if (best == null) {
        best = m;
      } else if (best.grip < 0) {
        best.grip = m.grip;
      }
    }
  }
  return best;
}

/** How fast cars drive at this grip, of the usual speed (in steps: every change is sent to everyone). */
export function paceAt(grip: number): number {
  if (grip < 0) return 1;
  const p = 0.65 + 0.35 * (grip - 0.3) / 0.4;
  return Math.round(Math.max(0.65, Math.min(1, p)) * 20) / 20;
}
