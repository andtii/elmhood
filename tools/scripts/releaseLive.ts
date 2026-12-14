// What the live site answers after a release, in a line per path. A path can be answered and still not be
// what it should: on 14 December 2026 /trains was "ok" while the town ran on made-up trains.

export type LiveLine = {
  /** Answered by the game server (not by the client's index.html, not an error). */
  routed: boolean;
  line: string;
  /** Answered, but without real data: the release goes on, and says so loudly. */
  warning?: string;
  /** It has only just started: ask again in a moment. */
  starting?: boolean;
};

/** What a path's answer says. Only the trains and the buses say where their data comes from here. */
export function liveLine(path: string, body: string): LiveLine {
  if (body.startsWith('error') || /^\s*<!doctype html/i.test(body)) {
    return { routed: false, line: `${path}: NOT the game server (${body.trim().slice(0, 60)})` };
  }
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
