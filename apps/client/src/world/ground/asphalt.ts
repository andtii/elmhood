// What the asphalt and what lies by it look like, in one place: by what was seen of Älmhult's streets (s753's words on #891, December 2026).
// In sun an old villa street is a light, slightly brown grey, clearly darker only than its kerb; a pavement much the same, a little browner;
// a drive a little darker and greyer; a stretch laid lately nearly black, which is the shader's patches (materials.ts). Our picture is
// darker than a photograph, so these are set by what they give beside the houses and the grass, not by the photographs' numbers.
export const ASPHALT = '#8f8b86', PAVEMENT = '#918a83', DRIVEWAY = '#807e7a', KERB = '#aeaca6';
/** The bigger roads, laid anew more often. */
export const MAIN_ROAD = '#757473';
/** The streets that are such: OpenStreetMap's kinds. */
export const isMain = (kind: string) => /^(trunk|primary|secondary|tertiary)(_link)?$/.test(kind);
/** Those kept bare with salt in winter: the national roads. (A guess: the county salts some of the others too.) */
export const isSalted = (kind: string) => /^(motorway|trunk|primary)(_link)?$/.test(kind);
