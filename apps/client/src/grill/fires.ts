// The fires that burn, as the server last told (net/net.ts).
import type { Fire } from '@elmhood/protocol';

export const fires = new Map<string, number>();
export function onFires(list: readonly Fire[]) { fires.clear(); for (const f of list) fires.set(f.place, f.until); }
