// The town map (M, the map button, gamepad Back): a flat, north-up map of the whole town with
// every player on it, and a jump to any spot or to any player. Zoomed out past the town's edge it
// is the region's map (region.ts): one small picture of it, the towns' names, every player and
// train at their places, and each built town's own map over it when zoomed in on that town.
//
// The picture is drawn at build time from the gen files (tools/scripts/mapimage.ts): a small
// overview of the whole town, and 500 m chunks at 1 m per pixel loaded only when zoomed in.
// Labels (streets, places) come from town/addresses.gen.json and town/places.gen.json and are drawn here, crisp at any
// zoom. Players come from the roster (store.ts), which the server sends about once a second
// only while the map is open; players near us move with the snapshots instead.
import { component } from 'sigx';
import { isOpen, parseTileId, type TownPlace } from '@elmhood/protocol';
import { loadPlaces, loadTownPlaces, placeTime } from '../places/store.ts';
import { me, teleport, jumpWait } from '../state.ts';
import { clientId, remotes } from '../net/net.ts';
import { sameWorld } from '../adventure/wear.ts';
import { golfRoundActive } from '../discgolf/store.ts';
import { busy, play, playing } from '../games/state.ts';
import { BOARDS, waitingAt } from '../games/boards.ts';
import { boardMax, type Kommun } from '@elmhood/protocol';
import { decodeLook } from '../kuller/lookCode.ts';
import { TOUCH } from '../device.ts';
import { BATHS } from '../swim/places.ts';
import { LAND, PARK } from '../wildlife/park.ts';
import { mapState, mapToggle, roster, clearRoster, wantRoster } from './store.ts';
import { hallUi } from '../hall/notes.ts';
import { clampView, facing, panBy, pick, toScreen, toWorld, visible, zoomAt, type Bounds, type MapView } from './view.ts';
import './map.css';
import region from '../../../../town/region.json';
import { areaKey, nearTown, townOfTile, type TownBox } from '../world/stream/towns.ts';
import grid from '../../../../town/grid.json';
import { groundWillBe } from '../world/light/lightPlan.ts';
import { beyond, mayRetry, tapAt, NAMES_UNTIL, onTheLine, titleAt, townNear, townsShown } from './region.ts';
import { Asked } from './asked.ts';
import { levelAt, SHARP_FROM, WIDE_FROM } from './levels.ts';
import { farLabels } from './farNames.ts';
import type { RegionManifest } from '../../../../tools/scripts/regionmap.ts';
import { currentPlans } from '../trains/carPose.ts';
import { poseAt, type Pose } from '../trains/plan.ts';
import { at as atLine } from '../world/rail/railData.ts';
import { FIELD } from '../balloon/flight.ts';
import { waitLine } from '../balloon/riding.ts';
import { BOATS, boatAt, newBoatFrame, STOPS as BOAT_STOPS } from '../boat/route.ts';
import { serverNow, timetable, trainsSeen } from '../trains/timetable.ts';
import { trainsOnLine } from '../hall/monitors.ts';
import { drawBorder, drawBorderName, loadKommun, mapBounds } from './kommun.ts';
import { drawTrails, loadTrails, pickTrail, trailLine, type Trail } from './trails.ts';
import { RANK } from '../taxi/rank.ts';
import { LAND as LAWN, STAGE } from '../konsert/place.ts';
import { mapText } from '../konsert/state.ts';
import { balloonPoi, bathPois, konsertPoi, boatPois, waterskiPoi, EXTRA, gamePois, mooseParkPoi, hillPois, isMade, parkPois, rinkPois, LABEL_H, layoutPois, MARK, placePois, poolPois, sightOf, STATIONS, taxiPoi, towerPoi, withRooms, type Placed, type Poi } from './pois.ts';
import { detailLoaders, loadTile, tileData } from '../world/tileIndex.ts';
import { hallsByTile, hallsOf } from '../hall/found.ts';
import { GAME_SPOTS } from '../games/spots.ts';
import { RINKS, skating } from '../skating/state.ts';
import { PARKS } from '../skateboard/parks.ts';
import { SLED_HILLS } from '../sledding/sled.ts';
import { sledding } from '../sledding/state.ts';
import { DOOR as TOWER_DOOR } from '../glide/site.ts';
import { BUSES_OFF, busNow, busWaits, fetchBusFeed, townPlan, worldFeed } from '../buses/store.ts';
import { prepare as prepareBuses } from '@elmhood/buses';
import { busCard, busSources, type BusMark } from '../buses/onMap.ts';
import { BusGlide, GLIDE_MS, MapBuses } from './buses.ts';
import { watched } from '../version/watch.ts';
import { typingIn } from '../hud/typing.ts';

type Manifest = Bounds & {
    overview: { file: string; mpp: number; w: number; h: number };
    chunk: { size: number; mpp: number; cols: number; rows: number; files: string[] };
};
type Label = { text: string; x: number; z: number; angle: number; tier: number; font: string; colour: string; minScale: number; place?: TownPlace };
/** A tapped spot may lie on a trail (the 🥾 layer): its card then names the trail. */
type OnTrail = { trail?: { id: string; name: string; len: number } };
type Sel = ({ kind: 'spot'; x: number; z: number } & OnTrail) | ({ kind: 'away'; x: number; z: number; name?: string } & OnTrail) | { kind: 'player'; id: number; name: string } | { kind: 'poi'; poi: Poi } | { kind: 'bus'; key: string; town: string };
type Dot = { id: number; name: string; x: number; z: number; colour: string; test: boolean; sx: number; sy: number };

const BASE = `${import.meta.env.BASE_URL}map/`;
/** The trails layer, on or off: kept for the next time the map opens. */
const trailsOn = { on: false };
/** What the map shows of the marks and the shops' names (the filter row): kept for the next time it opens. The
 *  shops only once Affärer is turned on. */
const shows = { spel: true, plats: true, shops: false };
type Show = keyof typeof shows;
/** Whether a building has a building.tsx of its own: what we have made (pois.ts `isMade`). */
const hand = (tile: string, b: string) => !!detailLoaders.get(tile)?.has(b);
/** The marks every town has from the start: the games' places, the stations, the bus terminal, Stortorget, the tower. */
const STATIC_POIS: Poi[] = [...gamePois(GAME_SPOTS.filter((s) => !s.season)), ...EXTRA, ...STATIONS, towerPoi(TOWER_DOOR), ...parkPois(PARKS), ...bathPois(BATHS), ...boatPois(BOAT_STOPS, BATHS), waterskiPoi(BATHS[0]!), mooseParkPoi(PARK, LAND), taxiPoi(RANK)];
/** The rinks' marks: drawn only while they are ice (section 50). */
const RINK_POIS: Poi[] = rinkPois(RINKS);
/** The sledding hills' marks: MTB, and Pulka while there is snow on them (section 54). */
// the sledding hills, and the places of one season at their feet (Paradisbacken's pulkor, its lift), bare and in the snow
const HILL_POIS: [Poi[], Poi[]] = [[...hillPois(SLED_HILLS, false), ...gamePois(GAME_SPOTS.filter((s) => s.season === 'bare'))], [...hillPois(SLED_HILLS, true), ...gamePois(GAME_SPOTS.filter((s) => s.season === 'snow'))]];
/** Below this zoom (px per metre) the overview is enough; above it the 1 m chunks load (levels.ts). */
const CHUNKS_FROM = SHARP_FROM;
/** Chunk images kept decoded at most (each 500 × 500 px, 1 MB): enough to cover a big screen. */
const KEEP_CHUNKS = 30;
/** The zoom a map opens at, and the closest a tap on a person in the list zooms out to. */
const OPEN_SCALE = TOUCH ? 0.6 : 0.8;
/** Farther out than this (px per metre) a town's streets and places have no labels. */
const LABELS_FROM = 0.08;
/** From this zoom (px per metre) the marks have their names beside them, where there is room. */
const NAMES_FROM = 0.12;
const MARK_FONT = '700 12px Nunito, system-ui, sans-serif';

// A town of the region has a map of its own (map/areas/<key>/, made like Älmhult's): the map shows
// the one of the town the player is at (world/stream/towns.ts), so a player in Älmhult never fetches
// another town's map. Its labels come from the town's addresses.gen.json.
const townAddresses = import.meta.glob<{ default: unknown }>('../../../../town/areas/*/addresses.gen.json');
const addressesOf = (key: string) => townAddresses[`../../../../town/areas/${key}/addresses.gen.json`];
const towns = region.towns as TownBox[];
const regionTowns = region.towns as (TownBox & { x: number; z: number })[];
/** whose map: '' Älmhult's, else a town's key */
let mapKey = '';
const baseOf = (key: string) => (key ? `${BASE}areas/${key}/` : BASE);
/** The map the player at (x, z) sees. */
const mapAt = (x: number, z: number) => (mapKey = nearTown(towns, (k) => addressesOf(k) !== undefined, x, z, mapKey));

const manifests = new Map<string, Promise<Manifest>>();
const loadManifest = (key: string) => {
    let p = manifests.get(key);
    if (!p) {
        p = fetch(`${baseOf(key)}manifest.json`).then((r) => {
            if (!r.ok) throw new Error(`kartans innehållsfil: HTTP ${r.status}`);
            return r.json() as Promise<Manifest>;
        }).catch((e) => { manifests.delete(key); throw e; });
        manifests.set(key, p);
    }
    return p;
};

// The region (region.ts): its picture is fetched only once the map shows something beyond the
// player's own town's map, so a player in Älmhult who never zooms out never downloads it.
let regionMan: RegionManifest | null = null, regionFailed = 0, regionAsking = false;
/** Fetches the region's manifest (once; again RETRY after a failure). */
const loadRegion = (onFail: (why: string) => void) => {
    if (regionMan || regionAsking || !mayRetry(regionFailed, performance.now())) return;
    regionAsking = true;
    fetch(`${BASE}region/manifest.json`).then((r) => {
        if (!r.ok) throw new Error(`traktens karta: HTTP ${r.status}`);
        return r.json() as Promise<RegionManifest>;
    }).then((m) => { regionMan = m; }, (e) => { regionFailed = performance.now(); onFail((e as Error).message); })
        .finally(() => { regionAsking = false; });
};
/** A picture that is asked for again RETRY after it failed to load. */
class Picture {
    img: HTMLImageElement | null = null;
    failed = 0;
    constructor(private src: string, private onFail: (why: string) => void, private onLoad: () => void) {}
    /** The picture when it has loaded, else null (and asking for it, when it may). */
    get(): HTMLImageElement | null {
        if (this.img?.complete && this.img.naturalWidth) return this.img;
        if (this.img || !mayRetry(this.failed, performance.now())) return null;
        const img = new Image();
        img.onload = () => this.onLoad();
        img.onerror = () => { this.failed = performance.now(); this.img = null; this.onFail(`${this.src}: laddades inte`); };
        img.src = this.src;
        this.img = img;
        return null;
    }
}
let regionPics: { picture: Picture; rails: Picture } | null = null;
/** The names between the towns (farNames.ts): asked for once the region's manifest has come, again after a failure. */
let regionNames: Asked<Label[]> | null = null;
const REGION = { minX: region.minX, minZ: region.minZ, maxX: region.maxX, maxZ: region.maxZ };
/** Älmhult's map covers its grid. */
const HOME_BOUNDS = { minX: grid.area.txMin * 250, maxX: (grid.area.txMax + 1) * 250, minZ: -(grid.area.tyMax + 1) * 250, maxZ: -grid.area.tyMin * 250 };
/** The built towns with a map of their own: Älmhult (''), and those with addresses; where each has ground. */
const BUILT = [{ key: '', b: HOME_BOUNDS }, ...towns.filter((t) => addressesOf(areaKey(t.name)) !== undefined).map((t) => ({ key: areaKey(t.name), b: { minX: t.minX, maxX: t.maxX, minZ: t.minZ, maxZ: t.maxZ } }))];
const builtNames = new Set(['Älmhult', ...towns.filter((t) => addressesOf(areaKey(t.name)) !== undefined).map((t) => t.name)]);

/** The buildings of town `key` that have a room one can go into (pois.ts `withRooms`), and its halls with a pool: from its tiles' halls.ts,
 *  those tiles' data fetched once (a few, about 100 kB; mostly loaded already round the player). */
type Rooms = { of: Set<string>; pools: Poi[] };
const roomsOf = new Map<string, Promise<Rooms>>();
function townRooms(key: string): Promise<Rooms> {
    let p = roomsOf.get(key);
    if (!p) {
        const ids = [...hallsByTile.keys()].filter((id) => { const { tx, ty } = parseTileId(id); return townOfTile(towns, tx, ty) === key; });
        p = Promise.all(ids.map((id) => { const t = tileData.get(id); return t ? Promise.resolve(t) : (loadTile(id) ?? Promise.reject(new Error(id))); }))
            .then((ts) => ({ of: new Set(ts.flatMap((t) => [...withRooms(t.buildings, hallsOf(t).filter((h) => h.mark !== false && !h.pool).map((h) => h.floor))])), pools: ts.flatMap((t) => poolPois(hallsOf(t))) }));
        p.catch(() => { if (roomsOf.get(key) === p) roomsOf.delete(key); });
        roomsOf.set(key, p);
    }
    return p;
}
/** The marks of a town's places: those with a room one can go into (pois.ts `placePois`), and its swimming halls. */
const townPlacePois = (key: string, ps: Parameters<typeof placePois>[0]) => townRooms(key).then((rooms) => [...placePois(ps, hand, (p) => !!p.b && rooms.of.has(p.b)), ...rooms.pools]);

// The buses (buses.ts): every bus on the road in the towns the map shows, from the world's plan and
// delays; a town's timetable is fetched the first time the map shows it, Skåne's live feed only while
// it shows a Skåne town. Nothing while the map is closed.
const mapBuses = new MapBuses(busSources(), { have: townPlan, prepare: prepareBuses, worldFeed, fetchFeed: fetchBusFeed, waits: busWaits });
const busGlide = new BusGlide();
/** A bus's mark: its line number on a plate, with a point the way it drives. */
const BUS_H = 18;

const labelsOf = new Map<string, Promise<Label[]>>();
const SETTLEMENT = new Set(['town', 'locality', 'neighbourhood', 'hamlet', 'suburb', 'village', 'quarter']);
const LANDMARK = new Set(['train_station', 'church', 'chapel', 'supermarket', 'school', 'college', 'civic']);
function loadLabels(key: string): Promise<Label[]> {
    const had = labelsOf.get(key);
    if (had) return had;
    const source = key ? addressesOf(key)!() : watched(() => import('../../../../town/addresses.gen.json'))();
    const labelsP = Promise.all([source, key ? loadTownPlaces(key) : loadPlaces()]).then(async ([m, towns]) => {
        const d = (m.default ?? m) as unknown as {
            streets: { s: string; x: number; z: number; yaw: number; len: number }[];
            places: { n: string; kind: string; x: number; z: number }[];
        };
        const out: Label[] = [];
        // the sights have marks of their own (pois.ts): no label for them, nor for a landmark a mark stands at
        // the rooms' marks fail alone (a hall tile's data didn't come): the labels stand without them
        const marks = [...STATIC_POIS, ...await townPlacePois(key, towns).catch(() => [])];
        const marked = (n: string, x: number, z: number) => marks.some((q) => q.name === n || Math.hypot(q.x - x, q.z - z) < 80);
        // shops, cafés …: from close up, with a dot that says whether they are open; only those we have made
        const mapped = new Set(d.places.map((p) => p.n));
        for (const p of towns) {
            if (mapped.has(p.name) || sightOf(p) || !isMade(p, hand)) continue;          // a landmark below, a mark, or not made
            const main = p.kind === 'grocery' || p.kind === 'library';
            out.push({ text: p.name, x: p.x, z: p.z, angle: 0, tier: main ? 3 : 4, font: '600 11px Nunito, system-ui, sans-serif', colour: '#6b4a2a', minScale: main ? 0.9 : p.kind === 'office' || p.kind === 'service' ? 3 : 1.8, place: p });
        }
        for (const p of d.places) {
            if (p.kind === 'municipality') continue;
            // only a town's or a part of town's name: a landmark has its mark when there is something to do there, else none
            const place = towns.find((q) => q.name === p.n);
            if (!SETTLEMENT.has(p.kind)) continue;
            if (LANDMARK.has(p.kind) && p.kind !== 'supermarket' && marked(p.n, p.x, p.z)) continue;
            const big = SETTLEMENT.has(p.kind) || p.kind === 'train_station' || p.n === 'IKEA Älmhult';
            const mid = LANDMARK.has(p.kind);
            out.push({
                text: p.n, x: p.x, z: p.z, angle: 0, tier: big ? 0 : mid ? 1 : 3,
                font: big ? '700 13px Nunito, system-ui, sans-serif' : '600 11px Nunito, system-ui, sans-serif',
                colour: big ? '#2c2c34' : '#6b4a2a', minScale: big ? 0 : mid ? 0.5 : 1.3,
                place,
            });
        }
        for (const s of d.streets) {
            // along the street, never upside down
            let a = Math.atan2(-Math.cos(s.yaw), -Math.sin(s.yaw));
            if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
            out.push({ text: s.s, x: s.x, z: s.z, angle: a, tier: 2, font: 'italic 500 11px Nunito, system-ui, sans-serif', colour: '#4d4d55', minScale: s.len >= 300 ? 0.45 : s.len >= 120 ? 0.9 : 1.6 });
        }
        // the important first: they win where labels would overlap
        return out.toSorted((p, q) => p.tier - q.tier || q.minScale - p.minScale);
    });
    labelsOf.set(key, labelsP);
    return labelsP;
}

const overviews = new Map<string, HTMLImageElement>();
/** The overview picture of `key`'s map (one small file), loading from the first ask. */
function overviewOf(m: Manifest, key: string): HTMLImageElement {
    let img = overviews.get(key);
    if (!img) { img = new Image(); img.src = baseOf(key) + m.overview.file; overviews.set(key, img); }
    return img;
}

/** Fetch the manifest, the overview and the labels quietly a while after joining, so the first
 *  open of the map draws the town at once (about 200 kB). */
function prefetch() {
    const key = mapAt(me.position.x, me.position.z);
    loadManifest(key).then((m) => overviewOf(m, key)).catch(() => {});
    loadLabels(key).catch(() => {});
}

const JACKET = new Map<string, string>();
/** A player's dot colour: their jacket (the figure code), cached per code. */
function colourOf(look: string): string {
    let c = JACKET.get(look);
    if (!c) { c = decodeLook(look)?.jacket ?? '#C9503A'; JACKET.set(look, c); }
    return c;
}

/** What the browser check reads (probe.ts): the players drawn in the last frame, in CSS px of the canvas. */
const boatOnMap = newBoatFrame();
/** The balloon's mark says when it flies next: worked out once a minute. */
let balloonMin = -1, balloonNow: Poi;
function balloonMark(): Poi {
    const t = serverNow(), m = Math.floor(t / 60_000);
    if (m !== balloonMin) { balloonMin = m; balloonNow = balloonPoi(FIELD, waitLine(t)); }
    return balloonNow;
}

/** The concert's, on its day (worked out once a minute too). */
let konsertMin = -1, konsertNow: Poi[] = [];
function konsertMark(): Poi[] {
    const t = serverNow(), m = Math.floor(t / 60_000);
    if (m !== konsertMin) { konsertMin = m; const when = mapText(t); konsertNow = when ? [konsertPoi(STAGE, LAWN, when)] : []; }
    return konsertNow;
}

export const mapProbe = { busMs: 0, buses: [] as { key: string; town: string; line: string; sx: number; sy: number; standing: boolean }[], trains: 0, at: null as null | ((x: number, z: number) => [number, number]), dots: [] as Dot[], canvas: null as HTMLCanvasElement | null, marks: [] as { id: string; sx: number; sy: number; label: boolean }[] };

/** For a game's mark: who waits at its board (" · 2 av 4 väntar"), else nothing. */
const waitText = (p: Poi): string => {
    const b = p.id.startsWith('game:') ? BOARDS.find((q) => `game:${q.id}` === p.id) : undefined;
    const w = b && waitingAt(b, play.games);
    return w ? ` · ${w.players.length} av ${boardMax(b.kind)} väntar` : '';
};

const dist = (x: number, z: number) => Math.hypot(x - me.position.x, z - me.position.z);
const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

/** A load test's players: on the map, but none of the people. */
const TEST_DOT = '#8A8F9C';

/** Everyone to draw but us: the roster, with players near us where the snapshots have them. */
const others = (): Dot[] => {
    if (playing() || mapState.hidden) return [];
    const mine = clientId(), out: Dot[] = [];
    for (const p of roster.players) {
        if (p.id === mine) continue;
        let x = p.x, z = p.z;
        const r = remotes.get(p.id);
        if (r?.samples.length) { const e = r.samples[r.samples.length - 1].e; if (!sameWorld(e.adv)) continue; x = e.x; z = e.z; }
        out.push({ id: p.id, name: p.name, x, z, colour: p.test ? TEST_DOT : colourOf(p.look), test: p.test === true, sx: 0, sy: 0 });
    }
    return out;
};

export const TownMap = component((ctx) => {
    const ui = ctx.signal({ busText: '', sel: null as Sel | null, people: false, failed: '', title: 'Älmhult', trails: trailsOn.on, show: { ...shows } });
    const flip = (k: Show) => { shows[k] = !shows[k]; ui.show = { ...shows }; const s = ui.sel; if (s?.kind === 'poi' && !shows[s.poi.group]) ui.sel = null; };
    let trails: Trail[] = [];
    const showTrails = (on: boolean) => {
        ui.trails = trailsOn.on = on;
        const s = ui.sel;
        if (!on) { if (s && (s.kind === 'spot' || s.kind === 'away') && s.trail) ui.sel = { ...s, trail: undefined }; return; }
        loadTrails().then((f) => { trails = f.trails; }).catch((e) => { ui.failed = (e as Error).message; });
    };
    if (trailsOn.on) showTrails(true);
    let canvas: HTMLCanvasElement | null = null;
    // each built town's map, fetched the first time it is shown (its manifest, overview and labels)
    // (a manifest that failed is asked for again RETRY later, not every frame)
    type Layer = { man: Manifest | null; labels: Asked<Label[]>; pois: Asked<Poi[]>; asking: boolean; failed: number };
    const layers = new Map<string, Layer>();
    const layerOf = (key: string): Layer => {
        let l = layers.get(key);
        if (!l) layers.set(key, (l = { man: null, labels: new Asked(() => loadLabels(key).catch((e: unknown) => { labelsOf.delete(key); throw e; })), pois: new Asked(() => (key ? loadTownPlaces(key) : loadPlaces()).then((ps) => townPlacePois(key, ps))), asking: false, failed: 0 }));
        if (!l.man && !l.asking && mayRetry(l.failed, performance.now())) {
            const made = l;
            made.asking = true;
            loadManifest(key).then((m) => { made.man = m; ui.failed = ''; }, (e) => { made.failed = performance.now(); ui.failed = (e as Error).message; })
                .finally(() => { made.asking = false; });
        }
        // the labels and the places' marks: asked again after a failure (a hall tile's data), until they come
        l.labels.get(performance.now());
        l.pois.get(performance.now());
        return l;
    };
    /** the map of the town the player is at: always drawn, prefetched */
    let home = '';
    const chunks = new Map<string, HTMLImageElement>(), countryChunks = new Map<string, HTMLImageElement>(), middleChunks = new Map<string, HTMLImageElement>(), wideChunks = new Map<string, HTMLImageElement>();
    let view: MapView = { cx: me.position.x, cz: me.position.z, scale: OPEN_SCALE, w: 1, h: 1 };
    let raf = 0;
    /** the marks drawn in the last frame (a tap picks among them) */
    let placed: Placed[] = [];

    /** the kommun's border: fetched when the map opens (asked again after a failure) */
    const border = new Asked(() => loadKommun());
    let limits: { of: Kommun | null; b: Bounds } = { of: null, b: REGION };
    const bounds = (): Bounds => {
        const k = border.value ?? null;
        if (limits.of !== k) limits = { of: k, b: mapBounds(REGION, k) };
        return limits.b;
    };
    const homeBounds = () => layers.get(home)?.man ?? BUILT.find((b) => b.key === home)?.b ?? HOME_BOUNDS;

    const open = () => {
        if (mapState.open || golfRoundActive()) return;
        document.exitPointerLock?.();
        mapState.open = true; mapState.note = ''; ui.failed = '';
        ui.sel = null; ui.people = false;
        view = { ...view, cx: me.position.x, cz: me.position.z, scale: Math.max(view.scale, OPEN_SCALE) };
        wantRoster('map', true);
        home = mapAt(me.position.x, me.position.z);
        layerOf(home);
        busGlide.reset();
        raf = requestAnimationFrame(frame);
    };
    const close = () => {
        if (!mapState.open) return;
        mapState.open = false;
        ui.sel = null;
        wantRoster('map', false);
        clearRoster();
        cancelAnimationFrame(raf);
        mapProbe.dots = []; mapProbe.buses = [];
    };
    const toggle = (o?: boolean) => ((o ?? !mapState.open) ? open() : close());
    mapToggle.fn = toggle;
    const early = window.setTimeout(prefetch, 8000);

    const onKey = (e: KeyboardEvent) => {
        if (typingIn(e.target)) return;
        // (not over a note one is writing or has in the hand: hall/HallHud.tsx)
        if (e.code === 'KeyM' && !e.repeat && (mapState.open || !hallUi.moving && !hallUi.writing)) { e.preventDefault(); toggle(); }
        else if (e.code === 'Escape' && mapState.open) { e.preventDefault(); close(); }
        else if (mapState.open && (e.key === '+' || e.key === '=')) zoomBy(1.5);
        else if (mapState.open && (e.key === '-' || e.key === '_')) zoomBy(1 / 1.5);
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => { clearTimeout(early); window.removeEventListener('keydown', onKey); cancelAnimationFrame(raf); if (mapToggle.fn === toggle) mapToggle.fn = null; });

    const zoomBy = (k: number) => { view = zoomAt(view, k, view.w / 2, view.h / 2, bounds()); };

    // ------------------------------------------------------------ input: drag, pinch, wheel, tap
    const pts = new Map<number, { x: number; y: number }>();
    let downAt = 0, moved = 0, pinch = 0;
    const local = (e: PointerEvent | WheelEvent) => {
        const r = canvas!.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
        canvas!.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, local(e));
        if (pts.size === 1) { downAt = performance.now(); moved = 0; }
        if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); moved = 99; }
        e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
        const prev = pts.get(e.pointerId);
        if (!prev) return;
        const p = local(e);
        if (pts.size === 1) {
            view = panBy(view, p.x - prev.x, p.y - prev.y, bounds());
            moved += Math.hypot(p.x - prev.x, p.y - prev.y);
        } else if (pts.size === 2) {
            const other = [...pts].find(([id]) => id !== e.pointerId)![1];
            const d = Math.hypot(p.x - other.x, p.y - other.y);
            const mx = (p.x + other.x) / 2, my = (p.y + other.y) / 2, pmx = (prev.x + other.x) / 2, pmy = (prev.y + other.y) / 2;
            if (pinch > 0 && d > 0) view = zoomAt(view, d / pinch, mx, my, bounds());
            view = panBy(view, mx - pmx, my - pmy, bounds());
            pinch = d;
        }
        pts.set(e.pointerId, p);
    };
    const onUp = (e: PointerEvent) => {
        const p = pts.get(e.pointerId);
        pts.delete(e.pointerId);
        if (pts.size < 2) pinch = 0;
        if (p && pts.size === 0 && moved < 8 && performance.now() - downAt < 700) tap(p.x, p.y);
    };
    const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const p = local(e);
        view = zoomAt(view, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), p.x, p.y, bounds());
    };
    /** The drawn bus nearest (sx, sy) within `reach` px, standing or driving. */
    const nearBus = (sx: number, sy: number, reach: number, standing: boolean) => {
        let best: (typeof mapProbe.buses)[number] | null = null, bd = reach;
        for (const b of mapProbe.buses) { if (b.standing !== standing) continue; const d = Math.hypot(b.sx - sx, b.sy - sy); if (d <= bd) { bd = d; best = b; } }
        return best;
    };
    const tap = (sx: number, sy: number) => {
        mapState.note = '';
        const reach = TOUCH ? 22 : 14;
        // a player right under the finger first (one often stands at a game's place), then a mark
        // (a game's place, a sight), the nearest drawn within reach, then a player farther off
        const close = mapProbe.dots.find((q) => q.id === pick(mapProbe.dots, sx, sy, reach / 2));
        if (close) { ui.sel = { kind: 'player', id: close.id, name: close.name }; return; }
        // a bus standing at a stop is drawn over the marks: it comes before them
        const bus0 = nearBus(sx, sy, reach, true);
        if (bus0) { ui.sel = { kind: 'bus', key: bus0.key, town: bus0.town }; return; }
        let best: Placed | null = null, bd = reach;
        for (const m of placed) { const d = Math.hypot(m.sx - sx, m.sy - sy); if (d <= bd) { bd = d; best = m; } }
        if (best) { ui.sel = { kind: 'poi', poi: best.poi }; return; }
        // a bus driving
        const bus = nearBus(sx, sy, reach, false);
        if (bus) { ui.sel = { kind: 'bus', key: bus.key, town: bus.town }; return; }
        const id = pick(mapProbe.dots, sx, sy, reach);
        const d = mapProbe.dots.find((q) => q.id === id);
        if (d) { ui.sel = { kind: 'player', id: d.id, name: d.name }; return; }
        // the tapped spot when it is in a built town; else, zoomed out, a town's name (which may lie a
        // little outside its box) counts as its middle
        const [x, z] = toWorld(view, sx, sy);
        // on a trail (with the 🥾 layer shown) it is the tapped spot, its card naming the trail
        const tp = ui.trails ? pickTrail(trails, view, sx, sy, reach * 0.7) : null;
        if (tp) { ui.sel = { ...tapAt(x, z, BUILT.map((b) => b.b), null, groundWillBe), trail: { id: tp.trail.id, name: tp.trail.name, len: tp.trail.len } }; return; }
        const t = view.scale < NAMES_UNTIL ? townNear(regionTowns, (px, pz) => toScreen(view, px, pz), sx, sy, reach + 16) : null;
        ui.sel = tapAt(x, z, BUILT.map((b) => b.b), t && { name: t.name, x: t.x, z: t.z, built: builtNames.has(t.name) }, groundWillBe);
    };
    const attach = (el: HTMLCanvasElement | null) => {
        if (el === canvas) return;
        canvas = el; mapProbe.canvas = el;
        if (!el) return;
        el.addEventListener('pointerdown', onDown);
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = 0; });
        el.addEventListener('wheel', onWheel, { passive: false });
    };

    // ------------------------------------------------------------ drawing
    /** A chunk's picture once loaded (asking for it, keeping the KEEP_CHUNKS last used). */
    const chunkImage = (id: string, src: string, kept = chunks, keep = KEEP_CHUNKS): HTMLImageElement | null => {
        let img = kept.get(id);
        if (img) { kept.delete(id); kept.set(id, img); return img.complete && img.naturalWidth ? img : null; }
        img = new Image();
        img.src = src;
        kept.set(id, img);
        while (kept.size > keep) {
            const [k, old] = kept.entries().next().value!;
            old.src = ''; kept.delete(k);
        }
        return null;
    };

    function frame() {
        raf = requestAnimationFrame(frame);
        const c = canvas;
        if (!c) return;
        const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
        if (!w || !h) return;
        if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
        view = clampView({ ...view, w, h }, bounds());
        const g = c.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#e4e8d2';
        g.fillRect(0, 0, w, h);
        g.imageSmoothingEnabled = true;
        // the region under it all, once the screen shows anything beyond the player's town
        if (!regionMan && beyond(view, homeBounds())) loadRegion((why) => { ui.failed = why; });
        if (regionMan) {
            const fail = (why: string) => { ui.failed = why; }, ok = () => { ui.failed = ''; };
            regionPics ??= { picture: new Picture(`${BASE}region/${regionMan.picture.file}`, fail, ok), rails: new Picture(`${BASE}region/${regionMan.rails}`, fail, ok) };
            const img = regionPics.picture.get();
            if (img) {
                const [ox, oy] = toScreen(view, regionMan.minX, regionMan.minZ), k = regionMan.picture.mpp * view.scale;
                g.drawImage(img, ox, oy, regionMan.picture.w * k, regionMan.picture.h * k);
            }
            // the region's own level for this zoom (levels.ts): wide, middle or the country's sharp chunks (the towns' maps over them)
            const cm = regionMan.country, level = levelAt(view.scale);
            const lvl = !cm || level === 'region' ? null
                : level === 'sharp' ? { size: cm.size, mpp: cm.mpp, files: cm.files, dir: 'country', kept: countryChunks }
                : level === 'middle' ? { ...cm.mid, dir: 'middle', kept: middleChunks } : { ...cm.wide, dir: 'wide', kept: wideChunks };
            if (cm && lvl) {
                const v = visible(view), s = lvl.size;
                const c0 = Math.floor((v.minX - cm.minX) / s), c1 = Math.floor((v.maxX - cm.minX) / s);
                const r0 = Math.floor((v.minZ - cm.minZ) / s), r1 = Math.floor((v.maxZ - cm.minZ) / s);
                // keep at least what is on the screen (a big screen at the start of a level shows 20 or so)
                const keep = Math.max(KEEP_CHUNKS / 2, (c1 - c0 + 2) * (r1 - r0 + 2));
                for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
                    const file = lvl.files[`${col}_${row}`];
                    const pic = file ? chunkImage(`${col}_${row}`, `${BASE}region/${lvl.dir}/${file}`, lvl.kept, keep) : null;
                    if (!pic) continue;
                    const [sx, sy] = toScreen(view, cm.minX + col * s, cm.minZ + row * s), k = lvl.mpp * view.scale;
                    g.drawImage(pic, sx, sy, pic.naturalWidth * k + 0.5, pic.naturalHeight * k + 0.5);
                }
            }
        }
        mapProbe.at = (x, z) => toScreen(view, x, z);
        const want = townsShown(view, BUILT, (k) => !!layers.get(k)?.man, view.scale >= SHARP_FROM);
        for (const key of want.fetch) layerOf(key);
        const shown = want.draw;
        for (const key of shown) {
            const man = layers.get(key)?.man;
            if (!man) continue;
            const [ox, oy] = toScreen(view, man.minX, man.minZ);
            const overview = overviewOf(man, key);
            if (overview.complete && overview.naturalWidth)
                g.drawImage(overview, ox, oy, man.overview.w * man.overview.mpp * view.scale, man.overview.h * man.overview.mpp * view.scale);
            if (view.scale >= CHUNKS_FROM) {
                const v = visible(view), s = man.chunk.size;
                const c0 = Math.max(0, Math.floor((v.minX - man.minX) / s)), c1 = Math.min(man.chunk.cols - 1, Math.floor((v.maxX - man.minX) / s));
                const r0 = Math.max(0, Math.floor((v.minZ - man.minZ) / s)), r1 = Math.min(man.chunk.rows - 1, Math.floor((v.maxZ - man.minZ) / s));
                for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
                    const i = row * man.chunk.cols + col, img = chunkImage(`${key}|${i}`, baseOf(key) + man.chunk.files[i]);
                    if (!img) continue;
                    const [sx, sy] = toScreen(view, man.minX + col * s, man.minZ + row * s);
                    const k = man.chunk.mpp * view.scale;
                    // a hair larger, so no seams show between chunks
                    g.drawImage(img, sx, sy, img.naturalWidth * k + 0.5, img.naturalHeight * k + 0.5);
                }
            }
        }
        // zoomed out to the region's picture, its railways over the towns' maps, so the line runs through (the region's
        // levels have the towns' overviews in them, so above that the line is the same in and out of a town)
        if (regionMan && regionPics && view.scale < WIDE_FROM) {
            const rails = regionPics.rails.get();
            if (rails) {
                const [ox, oy] = toScreen(view, regionMan.minX, regionMan.minZ), k = regionMan.picture.mpp * view.scale;
                g.drawImage(rails, ox, oy, regionMan.picture.w * k, regionMan.picture.h * k);
            }
        }
        const kommun = border.get(performance.now());
        if (kommun) drawBorder(g, view, kommun);
        const sel = ui.sel;
        if (ui.show.spel && view.scale >= LABELS_FROM) for (const b of BOARDS) if (b.court) drawCourt(g, b.court, b.kind === 'fotboll', b.kind === 'hockey');
        if (ui.trails) drawTrails(g, view, trails, sel && (sel.kind === 'spot' || sel.kind === 'away') && sel.trail ? sel.trail.id : null);
        // the towns' names first, then the marks (none on another, names where there is room), then the streets and shops round them
        const boxes = drawTownNames(g);
        if (kommun) drawBorderName(g, view, kommun, boxes);
        const pois = [...STATIC_POIS, balloonMark(), ...konsertMark(), ...(skating.ice ? RINK_POIS : []), ...HILL_POIS[sledding.snow ? 1 : 0], ...shown.flatMap((k) => layers.get(k)?.pois.value ?? [])].filter((p) => ui.show[p.group]);
        g.font = MARK_FONT;
        placed = layoutPois(pois, (x, z) => toScreen(view, x, z), w, h, view.scale, (t) => g.measureText(t).width,
            { namesFrom: NAMES_FROM, selected: sel?.kind === 'poi' ? sel.poi.id : undefined, soft: boxes });
        for (const m of placed) {
            const r = MARK / 2;
            boxes.push([m.sx - r, m.sy - r, m.sx + r, m.sy + r]);
            if (m.labelBox) boxes.push(m.labelBox);
        }
        drawLabels(g, w, h, shown, boxes);
        drawBuses(g, w, h, false);
        drawMarks(g, placed);
        drawBuses(g, w, h, true);
        drawTrains(g);
        drawPlayers(g, w);
        const title = titleAt(regionTowns, view.cx, view.cz);
        if (ui.title !== title) ui.title = title;
    }

    /** Zoomed out: the towns' names, the built ones dark (a tap on one is a tap in the town), the rest grey. Their boxes. */
    function drawTownNames(g: CanvasRenderingContext2D): [number, number, number, number][] {
        const boxes: [number, number, number, number][] = [];
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        // zoomed out: the towns' names, the built ones dark (a tap on one is a tap in the town), the rest grey
        if (view.scale < NAMES_UNTIL) {
            g.font = '800 14px Nunito, system-ui, sans-serif';
            for (const t of regionTowns) {
                const [sx, sy] = toScreen(view, t.x, t.z), built = builtNames.has(t.name);
                const on = ui.sel?.kind === 'away' && ui.sel.name === t.name;
                g.beginPath(); g.arc(sx, sy, on ? 6 : 4.5, 0, Math.PI * 2);
                g.fillStyle = built ? '#2E3A5C' : '#9a968f'; g.fill(); g.lineWidth = 2; g.strokeStyle = on ? '#F2C14E' : '#fff'; g.stroke();
                const tw = g.measureText(t.name).width;
                boxes.push([sx - tw / 2 - 3, sy - 26, sx + tw / 2 + 3, sy - 8]);
                g.lineWidth = 3.5; g.strokeStyle = '#ffffffe0'; g.strokeText(t.name, sx, sy - 16);
                g.fillStyle = built ? '#1f2433' : '#8a867f'; g.fillText(t.name, sx, sy - 16);
            }
        }
        return boxes;
    }

    /** The towns' streets and places, where none meets `boxes` (what is drawn already). */
    function drawLabels(g: CanvasRenderingContext2D, w: number, h: number, shown: string[], boxes: [number, number, number, number][]) {
        const time = placeTime();
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        // the towns' own labels, then the names between them (each from its own zoom; the towns' win where they meet)
        const names = regionMan?.names;
        if (names && !regionNames) regionNames = new Asked(() => fetch(`${BASE}region/${names}`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); }).then(farLabels));
        const far = regionNames?.get(performance.now()) ?? [];
        const labels = [...(view.scale < LABELS_FROM ? [] : shown.flatMap((k) => layers.get(k)?.labels.value ?? [])), ...far];
        for (const l of labels) {
            if (view.scale < l.minScale || (l.place && !ui.show.shops)) continue;
            const [sx, sy] = toScreen(view, l.x, l.z);
            if (sx < -150 || sx > w + 150 || sy < -20 || sy > h + 20) continue;
            g.font = l.font;
            const tw = g.measureText(l.text).width, hw = (Math.abs(Math.cos(l.angle)) * tw + Math.abs(Math.sin(l.angle)) * 12) / 2 + 3;
            const hh = (Math.abs(Math.sin(l.angle)) * tw + Math.abs(Math.cos(l.angle)) * 12) / 2 + 2;
            const box: [number, number, number, number] = [sx - hw, sy - hh, sx + hw, sy + hh];
            if (boxes.some((b) => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) continue;
            boxes.push(box);
            g.save();
            g.translate(sx, sy); g.rotate(l.angle);
            g.lineWidth = 3; g.strokeStyle = '#ffffffd0'; g.strokeText(l.text, 0, 0);
            g.fillStyle = l.colour; g.fillText(l.text, 0, 0);
            if (l.place) {
                g.beginPath(); g.arc(-tw / 2 - 6, 0, 3, 0, Math.PI * 2);
                g.fillStyle = isOpen(l.place, time) ? '#2f9a50' : '#b5aca4'; g.fill();
            }
            g.restore();
        }
    }

    /** A court a team game is played on (court/, section 45): its outline in the game's colour, with the middle line. */
    function drawCourt(g: CanvasRenderingContext2D, c: NonNullable<(typeof BOARDS)[number]['court']>, grass: boolean, ice = false) {
        const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
        const at = (x: number, y: number) => toScreen(view, c.x + x * cs + y * sn, c.z - x * sn + y * cs);
        const hl = c.len / 2, hw = c.wid / 2, ring = [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)];
        g.beginPath(); ring.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        g.fillStyle = ice ? '#e2eef3dd' : grass ? '#3f8f45cc' : c.indoor ? '#3f6faecc' : '#3c8a4acc'; g.fill();
        g.lineWidth = 1.5; g.strokeStyle = ice ? '#8a96a0' : '#ffffff'; g.stroke();
        if (ice) g.strokeStyle = '#c8272d';
        const [m0, m1] = [at(0, -hw), at(0, hw)];
        g.beginPath(); g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]); g.stroke();
    }

    /** The marks: a game's a rounded square in its colours, a sight's a round sign; the name above where it fits. */
    function drawMarks(g: CanvasRenderingContext2D, list: Placed[]) {
        const sel = ui.sel;
        g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round';
        for (const m of list) {
            const on = sel?.kind === 'poi' && sel.poi.id === m.poi.id, r = MARK / 2 - (on ? 0 : 2);
            // a game a rounded square in its colours, a sight a round sign (a train is a square: section 19)
            g.beginPath();
            if (m.poi.group === 'spel') g.roundRect(m.sx - r, m.sy - r, r * 2, r * 2, 5); else g.arc(m.sx, m.sy, r, 0, Math.PI * 2);
            g.fillStyle = m.poi.bg; g.fill(); g.lineWidth = on ? 3 : 2; g.strokeStyle = on ? '#C9503A' : '#ffffff'; g.stroke();
            g.font = '12px system-ui, sans-serif'; g.fillStyle = m.poi.ink; g.fillText(m.poi.icon, m.sx, m.sy + 1);
            if (!m.labelBox) continue;
            g.font = MARK_FONT;
            const y = m.labelBox[1] + LABEL_H / 2;
            g.lineWidth = 3; g.strokeStyle = '#ffffffe0'; g.strokeText(m.poi.name, m.sx, y);
            g.fillStyle = '#1f2433'; g.fillText(m.poi.name, m.sx, y);
        }
        g.textAlign = 'left';
        mapProbe.marks = list.map((m) => ({ id: m.poi.id, sx: m.sx, sy: m.sy, label: !!m.labelBox }));
    }

    /** The trains: exactly where they run in a town (the plans), and on the line between the towns
     *  from their GPS or their times (hall/monitors.ts), on the region's line. */
    const tq: Pose = { line: null as never, head: 0, v: 0, flipped: false }, to = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
    function drawTrains(g: CanvasRenderingContext2D) {
        const t = serverNow(), drawn = new Set<string>(), out: { x: number; z: number }[] = [];
        for (const p of currentPlans()) {
            if (!poseAt(p, t, tq)) continue;
            atLine(tq.line, Math.max(0, Math.min(tq.line.len, tq.head - p.length / 2)), to);
            out.push({ x: to.x, z: to.z }); drawn.add(p.call.ident);
        }
        if (regionMan) for (const o of trainsOnLine(timetable.trains, trainsSeen.list, t, 42, 30000)) {
            if (drawn.has(o.ident)) continue;
            const [x, z] = onTheLine(regionMan.line, o.s);
            out.push({ x, z });
        }
        const trains = out.length;
        // the boats on Möckeln, as they go
        for (let k = 0; k < BOATS; k++) { const { x, z } = boatAt(k, t, 0, boatOnMap); out.push({ x, z }); }
        g.font = '13px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const [i, q] of out.entries()) {
            const [sx, sy] = toScreen(view, q.x, q.z);
            if (sx < -20 || sy < -20 || sx > view.w + 20 || sy > view.h + 20) continue;
            g.beginPath(); g.roundRect(sx - 9, sy - 9, 18, 18, 5);
            g.fillStyle = '#2E3A5C'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
            g.fillText(i < trains ? '🚆' : '⛴️', sx, sy + 1);
        }
        mapProbe.trains = trains;
    }

    /** The buses: a plate with the line number, a point the way it drives. Driving ones under the
     *  places' marks and the players; one standing at a stop (the terminal's bays under its mark) over
     *  the marks, so it can be seen and tapped there. */
    let busNowMarks: BusMark[] = [], busFrameMs = 0, busUpdateAt = 0;
    function drawBuses(g: CanvasRenderingContext2D, w: number, h: number, standing: boolean) {
        if (BUSES_OFF) { mapProbe.buses = []; return; }
        const t0 = performance.now();
        if (!standing) {
            // what the map needs for the towns on it: looked at once a step, as the buses are worked out
            if (t0 >= busUpdateAt) { mapBuses.update(visible(view), t0); busUpdateAt = t0 + GLIDE_MS; }
            // worked out GLIDE_MS apart and glided between: a frame costs next to nothing
            busNowMarks = busGlide.at(busNow(), (t) => mapBuses.marks(t));
            mapProbe.buses = [];
        }
        const sel = ui.sel, out = mapProbe.buses;
        g.font = '800 11px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        for (const b of busNowMarks) {
            if (b.standing !== standing) continue;
            const [sx, sy] = toScreen(view, b.x, b.z);
            if (sx < -30 || sy < -30 || sx > w + 30 || sy > h + 30) continue;
            const on = sel?.kind === 'bus' && sel.key === b.key && sel.town === b.town;
            const tw = Math.max(BUS_H, g.measureText(b.line).width + 10), r = BUS_H / 2;
            // the point the way it drives (north up: world -z is up on the screen)
            const px = b.dx, py = b.dz, reach = tw / 2 + 6;
            g.beginPath();
            g.moveTo(sx + px * reach, sy + py * reach);
            g.lineTo(sx + px * (reach - 7) - py * 5, sy + py * (reach - 7) + px * 5);
            g.lineTo(sx + px * (reach - 7) + py * 5, sy + py * (reach - 7) - px * 5);
            g.closePath();
            g.fillStyle = '#0e6b5c'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
            g.beginPath(); g.roundRect(sx - tw / 2, sy - r, tw, BUS_H, 5);
            g.fillStyle = b.live ? '#0e6b5c' : '#4f7a72'; g.fill(); g.lineWidth = on ? 3 : 2; g.strokeStyle = on ? '#F2C14E' : '#fff'; g.stroke();
            g.fillStyle = '#fff'; g.fillText(b.line, sx, sy + 1);
            out.push({ key: b.key, town: b.town, line: b.line, sx, sy, standing });
        }
        // what both passes cost this frame (ms), smoothed, for the probe
        busFrameMs = (standing ? busFrameMs : 0) + performance.now() - t0;
        if (!standing) return;
        mapProbe.busMs += (busFrameMs - mapProbe.busMs) * 0.1;
        // the tapped bus's card follows it (its text changes a few times a minute at most)
        if (sel?.kind === 'bus') {
            const b = busNowMarks.find((q) => q.key === sel.key && q.town === sel.town);
            const text = b ? `${busCard(b)} · ${fmtDist(dist(b.x, b.z))}` : 'Bussen har kört klart';
            if (ui.busText !== text) ui.busText = text;
        }
    }

    function drawPlayers(g: CanvasRenderingContext2D, w: number) {
        const dots = others();
        const sel = ui.sel;
        const names = w >= 600 || dots.filter((d) => !d.test).length <= 3;
        g.font = '700 12px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        for (const d of dots) {
            [d.sx, d.sy] = toScreen(view, d.x, d.z);
            const on = sel?.kind === 'player' && sel.id === d.id;
            g.beginPath(); g.arc(d.sx, d.sy, on ? 8 : d.test ? 4 : 6, 0, Math.PI * 2);
            g.fillStyle = d.colour; g.fill();
            g.lineWidth = 2; g.strokeStyle = on ? '#F2C14E' : '#fff'; g.stroke();
            if ((names && !d.test) || on) {
                g.lineWidth = 3; g.strokeStyle = '#ffffffe0'; g.strokeText(d.name, d.sx + 10, d.sy);
                g.fillStyle = '#1f2433'; g.fillText(d.name, d.sx + 10, d.sy);
            }
        }
        mapProbe.dots = dots.filter((d) => !d.test);
        if (sel?.kind === 'spot') { // a pin where the jump goes
            const [sx, sy] = toScreen(view, sel.x, sel.z);
            g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy - 16, 7, Math.PI * 0.75, Math.PI * 2.25); g.closePath();
            g.fillStyle = '#C9503A'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
        }
        // us: an arrow the way we face
        const [mx, my] = toScreen(view, me.position.x, me.position.z), [fx, fy] = facing(me.yaw);
        g.beginPath();
        g.moveTo(mx + fx * 12, my + fy * 12);
        g.lineTo(mx - fx * 7 - fy * 8, my - fy * 7 + fx * 8);
        g.lineTo(mx - fx * 3, my - fy * 3);
        g.lineTo(mx - fx * 7 + fy * 8, my - fy * 7 - fx * 8);
        g.closePath();
        g.fillStyle = '#1F6FEB'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
    }

    // ------------------------------------------------------------ jumping
    const go = () => {
        const sel = ui.sel;
        // no jump to a bus: it is there to look at
        if (!sel || sel.kind === 'away' || sel.kind === 'bus') return;
        if (busy()) { mapState.note = playing() ? 'Inga hopp under kurragömma' : 'Inga hopp under spelet'; return; }
        if (jumpWait() > 0) { mapState.note = 'Ett hopp i sekunden: försök igen strax'; return; }
        if (sel.kind === 'spot') teleport(sel.x, sel.z, me.yaw, 'spot');
        // a mark: just before its door or entrance, facing it; one goes in there, as walking up
        else if (sel.kind === 'poi') teleport(sel.poi.land.x, sel.poi.land.z, sel.poi.land.yaw, sel.poi.land.beside ? 'beside' : 'spot');
        else {
            const d = others().find((q) => q.id === sel.id);
            if (!d) { mapState.note = `${sel.name} har gått`; ui.sel = null; return; }
            teleport(d.x, d.z, 0, 'beside');
        }
        close();
    };
    const centreOn = (x: number, z: number) => { view = clampView({ ...view, cx: x, cz: z, scale: Math.max(view.scale, OPEN_SCALE) }, bounds()); };

    return () => {
        if (!mapState.open) return null;
        void mapState.version;
        const inRound = playing() || mapState.hidden;
        const sel = ui.sel;
        const people = inRound ? [] : others().filter((q) => !q.test).toSorted((a, b) => dist(a.x, a.z) - dist(b.x, b.z));
        const selP = sel?.kind === 'player' ? people.find((q) => q.id === sel.id) : undefined;
        const selDist = sel?.kind === 'poi' ? dist(sel.poi.x, sel.poi.z) : sel && sel.kind !== 'player' && sel.kind !== 'bus' ? dist(sel.x, sel.z) : selP ? dist(selP.x, selP.z) : 0;
        // a bus is to look at, not to jump to
        const canGo = !!sel && sel.kind !== 'away' && sel.kind !== 'bus';
        return (
            <div class="map">
                <canvas class="map-canvas" ref={attach} />
                <div class="map-top">
                    <b class="map-title">{ui.title}</b>
                    <button class={`map-btn map-trails-btn${ui.trails ? ' on' : ''}`} title="Vandringsleder och motionsspår" aria-pressed={ui.trails} onClick={() => showTrails(!ui.trails)}>🥾</button>
                    {!inRound && <button class="map-btn map-people-btn" onClick={() => { ui.people = !ui.people; }}>👥 {people.length}</button>}
                    <button class="map-btn map-close" title="Stäng (M eller Esc)" onClick={() => close()}>✕</button>
                </div>
                {ui.people && !inRound && (
                    <ul class="map-people">
                        {people.map((p) => (
                            <li><button class="map-person" data-id={p.id} onClick={() => { centreOn(p.x, p.z); ui.sel = { kind: 'player', id: p.id, name: p.name }; ui.people = false; }}>
                                <i style={{ background: p.colour }} />{p.name}<small>{fmtDist(dist(p.x, p.z))}</small>
                            </button></li>
                        ))}
                        {!people.length && <li class="map-none">{roster.at ? 'Ingen annan är inne just nu' : 'Letar efter spelare…'}</li>}
                    </ul>
                )}
                <div class="map-zoom">
                    <button class="map-btn" title="Zooma in (+)" onClick={() => zoomBy(1.6)}>+</button>
                    <button class="map-btn" title="Zooma ut (−)" onClick={() => zoomBy(1 / 1.6)}>−</button>
                    <button class="map-btn" title="Var är jag" onClick={() => centreOn(me.position.x, me.position.z)}>◎</button>
                </div>
                <div class="map-filters" role="group" aria-label="Visa på kartan">
                    {(['spel', 'plats', 'shops'] as const).map((k) => (
                        <button class={`map-btn map-filter${ui.show[k] ? ' on' : ''}`} data-filter={k} aria-pressed={ui.show[k]} onClick={() => flip(k)}>
                            {k === 'spel' ? 'Spel' : k === 'plats' ? 'Platser' : 'Affärer'}
                        </button>
                    ))}
                </div>
                {inRound && <div class="map-banner">Kurragömma pågår: de andra spelarna syns inte och hopp går inte förrän rundan är slut.</div>}
                {ui.failed && <div class="map-banner">Kartbilden gick inte att ladda ({ui.failed})</div>}
                {sel && (
                    <div class="map-sel">
                        <span>{sel.kind === 'bus' ? ui.busText : sel.kind === 'poi' ? `${sel.poi.icon} ${sel.poi.name}${sel.poi.what === sel.poi.name ? '' : ` · ${sel.poi.what}`}${waitText(sel.poi)}` : (sel.kind === 'spot' || sel.kind === 'away') && sel.trail ? trailLine(sel.trail, sel.kind === 'spot') : sel.kind === 'spot' ? 'Den här platsen' : sel.kind === 'away' ? (sel.name ? `${sel.name} · inte byggt än` : 'Här finns ingen mark att landa på än') : sel.name}{sel.kind === 'bus' ? '' : ` · ${fmtDist(selDist)}`}</span>
                        {!inRound && canGo && <button class="map-go" onClick={go}>{sel.kind === 'player' ? `Gå till ${sel.name}` : sel.kind === 'poi' ? 'Ta mig dit' : 'Hoppa hit'}</button>}
                        <button class="map-btn" onClick={() => { ui.sel = null; mapState.note = ''; }}>✕</button>
                        {mapState.note && <div class="map-note">{mapState.note}</div>}
                    </div>
                )}
                {!sel && !TOUCH && <div class="map-help">Dra för att flytta · hjulet zoomar · klicka på en plats eller en spelare för att hoppa dit · M eller Esc stänger</div>}
            </div>
        );
    };
});
