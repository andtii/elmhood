// The loaded tiles' playgrounds as children play on them (ground.ts), as the tile worker made them; and who is there near the player now (the probe).
import type { Ground } from './ground.ts';
import type { Now } from './visit.ts';
export const tileGrounds = new Map<string, Ground[]>();
export const playingHere = new Map<string, Pick<Now, 'x' | 'z' | 'yaw' | 'anim' | 'on'> & { does: string }>();
