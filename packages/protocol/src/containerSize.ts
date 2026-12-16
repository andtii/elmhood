// Cloudflare's container sizes (cores, MB). A server in one can't always see its own limit: each runs
// in a machine of its own with whole cores, held back from outside. Whoever started it knows.
import type { ServerStats } from './serverStats.ts';

export const SIZES: Record<string, { cores: number; memory: number }> = { lite: { cores: 1 / 16, memory: 256 }, basic: { cores: 1 / 4, memory: 1024 } };

/** With the limits of the size that was asked for, where the server doesn't see any. */
export function sized(s: ServerStats, size: string): ServerStats {
    const known = SIZES[size];
    return known ? { ...s, ...(s.cpuLimit > 0 ? {} : { cpuLimit: known.cores, unseen: true }), memLimit: s.memLimit > 0 ? s.memLimit : known.memory * 1_048_576 } : s;
}
