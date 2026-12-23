// What the live site answers after a release, in a line per path. A path can be answered and still not be
// what it should: on 14 December 2026 /trains was "ok" while the town ran on made-up trains.

import { PLANES_LATE_MS } from '../../packages/protocol/src/planeFeeds.ts';

export type LiveLine = {
  /** Answered by the game server (not by the client's index.html, not an error). */
  routed: boolean;
  line: string;
  /** Answered, but without real data: the release goes on, and says so loudly. */
  warning?: string;
  /** It has only just started: ask again in a moment. */
  starting?: boolean;
};

/** The planes: how long their feed has given nothing. (Nothing is asked while nobody plays, and that is no fault.) */
function planesLine(body: string): LiveLine {
  let b: { source?: unknown; since?: unknown; now?: unknown; note?: unknown } = {};
  try { b = JSON.parse(body) as typeof b; } catch { /* (no JSON: told as before) */ }
  const late = Number(b.since) > 0 ? Number(b.now) - Number(b.since) : 0;
  if (!(late > 0)) return { routed: true, line: '/planes: ok' };
  const why = `${String(b.source)}: ${String(b.note ?? '').slice(0, 160)}`, min = Math.round(late / 60_000);
  return { routed: true, line: `/planes: answers, but no planes for ${min} min (${why})`, warning: late > PLANES_LATE_MS ? `no planes in the sky of the live site for ${min} minutes (${why})` : undefined };
}

/** What a path's answer says. The trains, the buses and the planes say where their data comes from here. */
export function liveLine(path: string, body: string): LiveLine {
  if (body.startsWith('error') || /^\s*<!doctype html/i.test(body)) {
    return { routed: false, line: `${path}: NOT the game server (${body.trim().slice(0, 60)})` };
  }
  if (path === '/planes') return planesLine(body);
  if (path !== '/trains' && path !== '/buses') return { routed: true, line: `${path}: ok` };
  let source = '', note = '';
  try {
    const b = JSON.parse(body) as { source?: unknown; note?: unknown };
    source = String(b.source ?? ''); note = String(b.note ?? '');
  } catch { /* (no JSON: no source) */ }
  if (source === 'live') return { routed: true, line: `${path}: ok (live)` };
  const why = `${source || 'no source'}${note ? `: ${note.slice(0, 160)}` : ''}`;
  // (at night nobody reads the buses' feed: it stays at 'starting', and that is as it should be)
  if (path === '/buses' && note === 'starting') return { routed: true, line: `${path}: ok (by the timetable so far)`, starting: true };
  return {
    routed: true,
    line: `${path}: answers, but not live (${why})`,
    warning: path === '/trains' ? `the trains on the live site are NOT the real ones (${why})` : `the buses on the live site run by the timetable alone (${why})`,
    starting: source === 'loading',
  };
}
