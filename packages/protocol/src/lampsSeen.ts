// The streets (OSM ways) whose lamps somebody has seen: they stay where the pipeline sets them out, while a lamp nobody has seen steps
// out of a garden's drive (apps/client/src/world/props/lampsAside.ts). The same ones as LAMP_SIDES in tools/pipeline/src/area-fixes.ts,
// which a test holds this to: to have the pipeline read them from here, every tile's streets must be built again (streets-made.ts).
export const LAMPS_SEEN: ReadonlySet<string> = new Set(['w70376126', 'w70376127', 'w70376128']);
