// Paradisfjället's mountain as the client's build has it (vite.config.ts, `mountainFile`): worked out once and
// squeezed, some 2.7 MB (apps/client/src/berget/mountain.ts). Nothing is committed.
import { gzipSync } from 'node:zlib';
import { bake } from '../../apps/client/src/berget/bake.ts';
import { packMountain } from '../../apps/client/src/berget/mountain.ts';

export const mountainBytes = (): Uint8Array => gzipSync(packMountain(bake()), { level: 9 });
