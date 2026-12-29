// Every mark the map has wherever one is (pois.ts makes them), as they are now: the games' places, the stations, the bathing
// places, the lift … The map draws them and the search finds them, so what is on the one is in the other.
import { BATHS } from '../swim/places.ts';
import { LAND, PARK } from '../wildlife/park.ts';
import { FIELD } from '../balloon/flight.ts';
import { waitLine } from '../balloon/riding.ts';
import { HOME, waitLine as planeLine } from '../airplane/riding.ts';
import { STOPS as BOAT_STOPS } from '../boat/route.ts';
import { serverNow } from '../trains/timetable.ts';
import { RANK } from '../taxi/rank.ts';
import { onTrack, TRACK } from '../monster/depot.ts';
import { LAND as LAWN, STAGE } from '../konsert/place.ts';
import { mapText } from '../konsert/state.ts';
import { balloonPoi, planePoi, bathPois, dogBathPoi, konsertPoi, boatPois, waterskiPoi, EXTRA, gamePois, mooseParkPoi, hillPois, klintPoi, lookoutPois, parkPois, rinkPois, STATIONS, taxiPoi, towerPoi, truckPoi, type Poi } from './pois.ts';
import { GAME_SPOTS } from '../games/spots.ts';
import { DOG_BATH, dogBathLand } from '../swim/dogBath.ts';
import { RINKS, skating } from '../skating/state.ts';
import { PARKS } from '../skateboard/parks.ts';
import { SLED_HILLS } from '../sledding/sled.ts';
import { sledding } from '../sledding/state.ts';
import { DOOR as TOWER_DOOR } from '../glide/site.ts';
import { LOOKOUTS } from '../world/lookout/places.ts';
import { KLINT } from '../taxas/places.ts';

/** The marks every town has from the start: the games' places, the stations, the bus terminal, Stortorget, the tower. */
export const STATIC_POIS: Poi[] = [...gamePois(GAME_SPOTS.filter((s) => !s.season)), ...EXTRA, ...STATIONS, towerPoi(TOWER_DOOR), ...parkPois(PARKS), ...bathPois(BATHS), dogBathPoi(DOG_BATH.name, dogBathLand()), ...boatPois(BOAT_STOPS, BATHS), waterskiPoi(BATHS[0]!), mooseParkPoi(PARK, LAND), taxiPoi(RANK), truckPoi(TRACK, onTrack(-TRACK.half + 7, 0)), ...lookoutPois(LOOKOUTS), klintPoi(KLINT.land)];
/** The rinks' marks: drawn only while they are ice (section 50). */
const RINK_POIS: Poi[] = rinkPois(RINKS);
/** The sledding hills' marks: MTB, and Pulka while there is snow on them (section 54). */
// the sledding hills, and the places of one season at their feet (Paradisbacken's pulkor, its lift), bare and in the snow
const HILL_POIS: [Poi[], Poi[]] = [[...hillPois(SLED_HILLS, false), ...gamePois(GAME_SPOTS.filter((s) => s.season === 'bare'))], [...hillPois(SLED_HILLS, true), ...gamePois(GAME_SPOTS.filter((s) => s.season === 'snow'))]];
/** The balloon's mark and the jump plane's say when they fly next: worked out once a minute. */
let balloonMin = -1, flyers: Poi[];
function flyerMarks(): Poi[] {
    const t = serverNow(), m = Math.floor(t / 60_000);
    if (m !== balloonMin) { balloonMin = m; flyers = [balloonPoi(FIELD, waitLine(t)), planePoi(HOME, planeLine(t))]; }
    return flyers;
}

/** The concert's, on its day (worked out once a minute too). */
let konsertMin = -1, konsertNow: Poi[] = [];
function konsertMark(): Poi[] {
    const t = serverNow(), m = Math.floor(t / 60_000);
    if (m !== konsertMin) { konsertMin = m; const when = mapText(t); konsertNow = when ? [konsertPoi(STAGE, LAWN, when)] : []; }
    return konsertNow;
}

/** All of them that there are now: a rink while it is ice, the hill by its snow, the concert on its day. */
export const marksNow = (): Poi[] => [...STATIC_POIS, ...flyerMarks(), ...konsertMark(), ...(skating.ice ? RINK_POIS : []), ...HILL_POIS[sledding.snow ? 1 : 0]];
