// Whether the game server that runs is the one the release just built. On 22 December 2026 a release said "released" while
// the container went on with the image before: another road graph than the client's, so nobody saw a car. The server says in
// /health which build it is and what its road graphs hash to. Pure.

/** What was built: deploy/cloudflare/bin/server-build, and roadHashes (roadGraph.ts). */
export type Built = { build: string; roads: Record<string, number> };

/** What is wrong with the server that gave this /health; '' when it is the one that was built. */
export function notBuilt(health: string, built: Built): string {
  let h: { build?: unknown; roads?: unknown; areas?: { key?: unknown; roads?: unknown }[] } | null = null;
  try { h = JSON.parse(health); } catch { /* (an error, or a page) */ }
  if (!h || typeof h !== 'object') return `no answer (${health.trim().slice(0, 80)})`;
  if (typeof h.build !== 'string' || h.build === '') return 'it does not say which build it is, so it is an older one';
  if (h.build !== built.build) return `it runs build ${h.build.slice(0, 12)}, not ${built.build.slice(0, 12)}`;
  const theirs = new Map<unknown, unknown>([['', h.roads], ...(Array.isArray(h.areas) ? h.areas : []).map((a): [unknown, unknown] => [a.key, a.roads])]);
  const other = Object.keys(built.roads).filter((k) => theirs.get(k) !== built.roads[k]).map((k) => k || 'almhult');
  return other.length ? `it drives on other roads than the client in ${other.join(', ')}: nobody sees a car there` : '';
}
