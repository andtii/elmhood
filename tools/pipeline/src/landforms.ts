// Landforms (packages/protocol/src/landforms.ts) on the terrain model: the pipeline builds the
// tiles' terrain with them (build.ts, build-far.ts, apply-landforms.ts).
import { landformLift, LANDFORMS, type Landform } from '@elmhood/protocol';
import type { Dem } from './dem.ts';

export { LANDFORMS, lift, landformLift, landformsIn, type Landform } from '@elmhood/protocol';

/** The terrain model with the landforms on it. */
export function withLandforms(dem: Dem, forms: Landform[] = LANDFORMS): Dem {
  if (!forms.length) return dem;
  return { ...dem, height: (x, z) => dem.height(x, z) + landformLift(x, z, forms) };
}
