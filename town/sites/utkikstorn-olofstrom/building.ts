// The tower and its board: the same as the other lookout towers (apps/client/src/world/lookout/tower.ts).
import { LOOKOUTS } from '../../../apps/client/src/world/lookout/places.ts';
import { lookoutBuild } from '../../../apps/client/src/world/lookout/tower.ts';

export const build = lookoutBuild(LOOKOUTS['utkikstorn-olofstrom']);
