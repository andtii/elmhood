// The hall stands on a field: nothing of the field's grass grows up through its floor.
import type { Clearing } from '../../../apps/client/src/world/nature/clearings.ts';

export const clearings: Clearing[] = [-318, -304].map((z) => ({ pts: [[-1986, z], [-1953, z]], r: 8 }));
