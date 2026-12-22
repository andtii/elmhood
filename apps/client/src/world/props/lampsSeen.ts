// The streets (OSM ways) whose lamps somebody has seen: they stay where the pipeline sets them out, while a lamp nobody has seen steps
// out of a garden's drive (lampsAside.ts). The same ones as LAMP_SIDES in tools/pipeline/src/area-fixes.ts,
// which a test holds this to (tools/scripts/lampsSeen.test.ts): one list for both would want every tile's streets built again.
// (Not in packages/protocol: what is there restarts the game server when it changes.)
export const LAMPS_SEEN: ReadonlySet<string> = new Set(['w70376117', 'w70376118', 'w70376126', 'w70376127', 'w70376128']);
