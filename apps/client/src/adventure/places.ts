// Liatorp Adventures' people and spots, in world metres (x east, z = -north). Each stands clear of
// the houses (places.test.ts checks them against the tiles' footprints). Plain data.

export type NpcId = 'greta' | 'hasse' | 'ingvar' | 'britt' | 'pino' | 'micke' | 'fia' | 'pella' | 'agnes';

export interface Npc {
    id: NpcId;
    name: string;
    /** what they are, under the name */
    role: string;
    x: number; z: number;
    /** facing: 0 is north (-z) */
    yaw: number;
    /** their figure: a look drawn from this seed (kuller/look.ts lookFromSeed), the jacket set */
    seed: string;
    jacket: string;
    /** what they say when there is nothing to do */
    idle: string;
}

export const NPCS: Npc[] = [
    { id: 'greta', name: 'Greta', role: 'Guide', x: 7797, z: -12586, yaw: Math.PI * 0.85, seed: 'lia-greta', jacket: '#6FA36B',
        idle: 'Liatorp är litet men har mycket att göra. Titta efter folk med ett gult utropstecken över huvudet!' },
    { id: 'hasse', name: 'Hasse', role: 'Handlare på ICA', x: 7770, z: -12609, yaw: Math.PI * 0.9, seed: 'lia-hasse', jacket: '#C9503A',
        idle: 'Välkommen in! Vill du handla något?' },
    { id: 'ingvar', name: 'Ingvar', role: 'Vaktmästare på IP', x: 7812, z: -12390, yaw: Math.PI * 0.85, seed: 'lia-ingvar', jacket: '#2E3A5C',
        idle: 'En fin plan är en klippt plan.' },
    { id: 'britt', name: 'Britt', role: 'Brandmästare', x: 7712, z: -12608, yaw: Math.PI, seed: 'lia-britt', jacket: '#B3262A',
        idle: 'Kom ihåg: brandposter ska synas, även när det snöar.' },
    { id: 'pino', name: 'Pino', role: 'Pizzabagare', x: 7675, z: -12572, yaw: Math.PI / 2, seed: 'lia-pino', jacket: '#F6EFE4',
        idle: 'Ugnen är varm. Det är den alltid.' },
    { id: 'micke', name: 'Micke', role: 'På macken', x: 7690, z: -12545, yaw: Math.PI * 1.1, seed: 'lia-micke', jacket: '#F2C14E',
        idle: 'Fullt i tanken och rent på gården, så ska det vara.' },
    { id: 'fia', name: 'Fia', role: 'Lärare på skolan', x: 8147, z: -12499, yaw: Math.PI * 1.25, seed: 'lia-fia', jacket: '#6FB3D2',
        idle: 'Har du läst någon bra bok på sistone?' },
    { id: 'pella', name: 'Pella', role: 'Förskolan', x: 8112, z: -12555, yaw: Math.PI * 0.9, seed: 'lia-pella', jacket: '#F08F86',
        idle: 'Barnen är ute och leker. Det hörs!' },
    { id: 'agnes', name: 'Agnes', role: 'Vid ankdammen', x: 7736, z: -12925, yaw: -Math.PI / 2, seed: 'lia-agnes', jacket: '#FFB85C',
        idle: 'Änderna här känner igen mig. De vet att jag har bröd.' },
];

export const npcById = (id: NpcId) => NPCS.find((n) => n.id === id)!;

export type XZ = [number, number];

/** The garden beds behind ICA, for the vegetables: four beds along x, 12 m long. */
export const BEDS = { x0: 7790, x1: 7806, z: [-12574, -12570, -12566, -12562], w: 1.4 };
/** Cucumber plants on the first two beds, tomato plants on the last two. */
export const CUCUMBERS: XZ[] = BEDS.z.slice(0, 2).flatMap((z) => [1.5, 5.5, 9.5, 13.5].map((d): XZ => [BEDS.x0 + d, z]));
export const TOMATOES: XZ[] = BEDS.z.slice(2).flatMap((z) => [2.5, 5, 7.5, 10, 12.5].map((d): XZ => [BEDS.x0 + d, z]));

/** The football pitch at Liatorps IP: a corner and its two sides (the long one first). */
export const PITCH = { o: [7793, -12274] as XZ, long: [7828, -12377] as XZ, short: [7859, -12252] as XZ };

/** Things to find: books round the school, litter round the petrol station, teddies round the preschool. */
export const BOOKS: XZ[] = [[8138.4, -12481.8], [8121.1, -12504.9], [8161.7, -12492.1], [8114.2, -12482.1], [8119.8, -12527.1], [8122.7, -12511.8], [8160.2, -12501.0], [8162.3, -12517.9]];
export const LITTER: XZ[] = [[7670.2, -12526.6], [7671.8, -12593.2], [7671.0, -12532.2], [7659.3, -12557.2], [7695.6, -12602.0], [7686.3, -12529.7], [7650.3, -12545.4], [7721.6, -12555.8], [7688.2, -12600.1], [7708.5, -12602.1], [7720.7, -12550.7], [7658.0, -12600.8]];
export const TEDDIES: XZ[] = [[8122.3, -12576.3], [8086.7, -12532.9], [8140.5, -12550.9], [8136.9, -12541.2], [8088.1, -12525.6], [8129.9, -12559.9], [8092.6, -12567.2]];

export interface Spot { x: number; z: number; label: string }

/** Hydrants beside five streets. */
export const HYDRANTS: Spot[] = [
    { x: 7742.6, z: -12486.4, label: 'Bergkvistavägen' },
    { x: 8041.1, z: -12551.4, label: 'Regnbågsvägen' },
    { x: 8206.4, z: -12516.8, label: 'Tegnérvägen' },
    { x: 8223.0, z: -12707.0, label: 'Trädgårdsvägen' },
    { x: 8490.5, z: -12774.5, label: 'Virdavägen' },
];

/** Front doors the pizzas go to. */
export const DOORS: Spot[] = [
    { x: 7703.6, z: -12492.4, label: 'Bergkvistavägen' },
    { x: 7926.5, z: -12571.7, label: 'Regnbågsvägen' },
    { x: 8234.5, z: -12556.4, label: 'Tegnérvägen' },
    { x: 8268.2, z: -12630.8, label: 'Trädgårdsvägen' },
];

/** Where the ducks come to be fed, round the pond north of the village. */
export const DUCKS: Spot[] = [
    { x: 7707.4, z: -12921.2, label: 'norra stranden' },
    { x: 7727.9, z: -12961.4, label: 'östra stranden' },
    { x: 7699.8, z: -12932.3, label: 'vassen' },
    { x: 7678.2, z: -12964.0, label: 'västra stranden' },
];

/** Where the pond's ducks swim their circles: a middle and a radius, inside the water. */
export const POND_DUCKS: [number, number, number][] = [[7712, -12935, 3], [7718, -12945, 5], [7700, -12958, 3], [7725, -12948, 4]];
