// The builder's key on this device (photo jobs, AGENTS.md section 34). Its own file, so the game's
// menu can ask whether there is one without loading the photo page.
import { load } from '../storage.ts';

export const PHOTO_KEY = 'elmhood:photo-key';

/** Whether whoever plays here may take photos. */
export const isBuilder = () => load(PHOTO_KEY) !== null;

/** The photo page, at a place in the game. */
export const fotoUrl = (x: number, z: number) => `${import.meta.env.BASE_URL}foto/?x=${x.toFixed(1)}&z=${z.toFixed(1)}`;
