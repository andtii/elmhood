// The way from the game to the photo page (photo jobs, AGENTS.md section 34). Its own file, so the
// game's menu needn't load the photo page.

/** The photo page, at a place in the game. */
export const fotoUrl = (x: number, z: number) => `${import.meta.env.BASE_URL}foto/?x=${x.toFixed(1)}&z=${z.toFixed(1)}`;
