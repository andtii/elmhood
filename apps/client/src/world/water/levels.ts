// Each lake's one level, as the pipeline worked it out (tools/pipeline/src/build-lakes.ts → town/lakes.gen.json):
// a far block's lakes are labelled here as there (blockLakes.ts) and their level looked up by name, so a lake's
// water has one level wherever it is drawn. Lakes with no clear level aren't in the file: no water there.
// (The work itself is lakeLevels.ts, which node scripts use with the file read themselves.)
import lakesFile from '../../../../../town/lakes.gen.json';
import type { MidBlock } from '../mid/format.ts';
import { blockWaterOf, type Levels } from './lakeLevels.ts';

export { BLOCK, levelAt, PER, PIX } from './lakeLevels.ts';

const LEVELS = (lakesFile as { blocks: Levels }).blocks;

/** For each pixel of far block (bx, by), its lake's level, NaN where none. */
export const blockWater = (b: MidBlock, classes: Uint8Array, bx: number, by: number): Float32Array => blockWaterOf(LEVELS, b, classes, bx, by);
