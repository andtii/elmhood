// Hooks for the in-browser check (tools/scripts/browser-check.ts, `pnpm check:browser`).
// Exposed as `window.__elmhood` only with `?probe=1` in the URL (and in `pnpm dev`), so the built
// client the check loads is the one that deploys. Every hook only reads, except `go`, which makes
// the same jump as a ?pos= link or the address search, `look`, which holds the camera, and `draw`,
// which pauses drawing.
//
//   __elmhood.state()        joined, connected, our id, players online, tiles loaded, light cells shown, travelling
//                            (a ?pos= jump not landed yet), carry, fps
//   __elmhood.playing()      what one plays with now: 'keys', 'pad' or 'touch' (input/playing.ts)
//   __elmhood.player()       the player's capsule centre [x, y, z] and yaw, or null before it spawns
//   __elmhood.peers()        other players as this client has heard them: [id, x, y, z]
//   __elmhood.who()          who we are (pid, the name others see, our look code) and who the other
//                            players in our area are: { me, others: [{ id, pid, name, look }] }
//   __elmhood.serverNow()    the server clock (ms)
//   __elmhood.cars(t?)       every known car at server time t (default now): [id, x, z, yaw, v],
//                            and carsHeard(): server time of the newest car message handled
//   __elmhood.trains(t?)     every train on the tracks at server time t: [ident, product, x, z, m/s, standing]
//   __elmhood.riders()       the others who are in a train (trains/inside/): [id, their place in it, where they are drawn or null]
//   __elmhood.props()        loose props: id, kind, x, y, z, owner (0: nobody), remote
//   __elmhood.physics()      physics tick cost (ms, smoothed), ticks so far, bodies; the land's colliders waiting
//                            for the end of a ride and those made later (physics/later.ts), riding, the vehicle's speed
//   __elmhood.go(x, z, yaw)  jump there, like ?pos=x,z,yaw (lands once the ground has loaded;
//                            state().travelling until then; the server takes one jump a second)
//   __elmhood.turn(yaw)      face that way, on foot or on a bicycle, as the mouse does
//   __elmhood.look(pin)      hold the camera at { x, y?, z, yaw, pitch, fov } (player/pin.ts), without our
//                            figure, until look(null): for a picture from where a photo was taken
//   __elmhood.map()          the town map: open, hidden (kurragömma), the roster [id, name, x, z], and
//                            the players drawn in the last frame [id, x, y] (CSS px in the page), and the buses [run, town, line, x, y]
//   __elmhood.ground(x, z)   the ground height there (null: not loaded)
//   __elmhood.water(x, z)    the water's level there, a lake's (null: none), and whether the town tile there has its lakes
//   __elmhood.hud()          the HUD's pieces on screen (hud/boxes.ts) and the window size, for the
//                            overlap check
//   __elmhood.meter(on, small)  shows the performance overlay (meter/), or not
//   __elmhood.hitches()      the overlay's hitches so far: { count, last: [what made each, how long] } (meter/meter.ts)
//   __elmhood.programs()     the shader programs three.js has made: [name, cache key, used by]
//   __elmhood.callWith(names)   as if in a group call with these ([]: none), nobody rung: for the HUD check
//   __elmhood.rideNote(text)    a train ride's note in zone B for 4 s, for the HUD check
//   __elmhood.say(text)      a line for a moment beside it (hud/say.ts), as when a rare car goes by
//   __elmhood.events()       the event billboard: the button showing (near), the view open, slides
//                            the screen has drawn, the source ('live', 'sample', 'loading', 'down', 'offline') and how
//                            many events are upcoming
//   __elmhood.radio()        the radio: station, sound held back, manifest loaded, the file playing
//                            (src, its start in server ms), whether it was started on the speakers, where
//                            they are in it (s), server time
//   __elmhood.environment()  the time of day, daylight and weather the town shows (sky/environment.ts)
//   __elmhood.folk(t?)       the townsfolk near us at server time t (default now), on their shared walk:
//                            [id, x, z]; folkDrawn(): where they are drawn now; folkAt(ms): show the
//                            townsfolk as of that moment (null: none at all)
//   __elmhood.crossings()    the level crossings (crossings/): each with how far its barriers are down (0..1), its lamps, and its
//                            closings from now on [warn, down, train from, to, up] (ms from now)
//   __elmhood.addTrain(q)    a test train, as ?train= makes them, its time from now
//   __elmhood.sky(q)         show another time, date or weather: sky('time=23&weather=snow'), '' for now's
//   __elmhood.music()        the music player: songs in the library, the song chosen, playing, where in it (s), and the element with the song cache (el.cache: kept, ready, fetching),
//                            the queue (list, shuffle, repeat, what is queued) and the <audio> element's state
//   __elmhood.tune(id)       tune the radio to a station ('' = off), as a tap on it in the panel
//   __elmhood.ambience()     the town's sounds: whether audio runs, the master gain now and the one it
//                            glides to, the layers playing, moving things heard (cars, buses, trains), bird songs and other one-shots so far
//   __elmhood.townsound()    the townsfolk's own sounds (folksound/): manifest loaded, people heard near, lines said,
//                            clips played and the last few, loops going (crowd, café, schoolyard, suitcases ...)
//   __elmhood.places(t?)    the shop fronts drawn near the player, open or not, how far their doors are open, and the time of the week
//                            they go by ({ day: 0 = Monday, min }); t: go by that time from now on
//                            (null: the town's again); tag: the one shown over the place you look at
//   __elmhood.bus()          riding a bus (buses/riding.ts): the ride (bus, seat, stop pressed), the prompt, and the
//                            solid buses near us (where, speed, standing, doors open, stop ahead, their doors)
//   __elmhood.waterski()     water skiing (waterski/): the prompt, the line, the anim, the motorboats drawn
//   __elmhood.airplane()     the jump plane (airplane/): our ride, where it is, the line where it stands
//   __elmhood.balloon()      the hot-air balloon (balloon/): our ride, where it is, the line on its field, how many others are aboard
//   __elmhood.konsert()      the concert in the park (konsert/): the stage there, what is played, the line, dancing, how loud and where in the song
//   __elmhood.boat()         the boat over Möckeln (boat/): our ride, where both are, when the next ones go from each jetty
//   __elmhood.busSkipTo(s)   under ?buses=H, move the buses' clock on to s seconds into its day (never back): how far (s)
//   __elmhood.busSound()     the buses' sounds (buses/sound.ts): the cab's sound runs, what was played lately
//   __elmhood.shuffle()      shuffleboard: the tables, the card, the prompt, the aim
//   __elmhood.basket()       basket: the courts, the card, the shot, the prompt, the aim
//   __elmhood.bowling()      bowling: the lanes, the card, the prompt, the ball, the aim
//   __elmhood.boule()        boule: the courts, the card, the aim, the camera's state
//   __elmhood.pool()         pool: the tables, the card of mine or the one I stand by, the prompt, the aim
//   __elmhood.bikes()        bicycles: the one we ride (mine, 0: none), what the prompt offers, the places in the loaded
//                            stands [id, x, y, z, the bicycle in it or 0], and those away from home, as we have heard
//   __elmhood.glide()        Vattentornet (glide/): what the prompt offers, the gear worn, flying or in the lift, the
//                            screen's dark, height over the ground and speed (km/h) while flying; glide(yaw, up): out into the
//                            air here, `up` m higher, as from the jump plane
//   __elmhood.seats()        sitting (seats/): what Z offers, the seat we sit on, the anim, the seats on offer near
//   __elmhood.elljus()       the lit track (elljus/): ski tracks or not, what the player does on one ('' / jog / ski), the anim
//   __elmhood.snowmen()      the snowmen (snowmen/): the season, whether the player may be thrown at, those near [key, x, z, m away, where it faces (rad)], balls thrown, hits
//   __elmhood.refuse()       the refuse truck (refuse/): where it is now, whether it backs, how fast (null: none)
//   __elmhood.taxi()         the taxis (taxi/): the one we drive, what the prompt offers, the speed and why it waits, where all of them are, and who rides along in which
//   __elmhood.skating()      the rinks (skating/): ice or not, whether the player skates, the anim, the rinks
//   __elmhood.skate()        boards (skateboard/): the parks and which are made, what the prompt offers, riding or
//                            carrying which board, the anim, the rack places [id, kind, x, z]
//   __elmhood.flyg(go?)     the flying game (flyg/): open, the prompt, the flight; true goes in through the portal
//   __elmhood.bmx(go?)      BMX in the factory (bmx/): open, the prompt, the ride; true goes in through the door
//   __elmhood.fjall(g?)     Paradisfjället (fjallet/): open, the prompt, the run (mode, place, speed, score);
//                           with 'board' or 'ski' (game open) a run starts
//   __elmhood.pets()         the animals that follow players (pets/): how many are drawn, and each: whose (-1: ours), kind, place, speed, sitting (0..1), glad (s, -1: not)
//   __elmhood.gym()          the outdoor gym (gym/): whether X offers it, the pass as its rules have it, the figure's anim
//   __elmhood.tramp()        trampolines (trampoline/): the prompt, the lines on the screen, the anim, the nearest five
//   __elmhood.swim()         swimming (swim/): the line on the screen, the anim, the water's level, depth and warmth here
//   __elmhood.children()     who is at the playground near the player (playing/Children.tsx): where, and what they do
//   __elmhood.gardeners()    who works in the gardens near the player (townsfolk/Gardeners.tsx): where, with what
//   __elmhood.cats()         the villas' cats near the player (wildlife/Cats.tsx): where each is and what it does
//   __elmhood.squirrels()    the squirrels of the loaded tiles (wildlife/squirrels.ts), with their trees
//   __elmhood.fowl()         the mallards and swans near by (wildlife/waterfowl.ts), a flock each
//   __elmhood.moose()        the moose park (wildlife/tame.ts): the prompt, the nearest tame one and how far off, who comes, eating or not
//   __elmhood.sled()         sledding (sledding/): snow on the hills, the pulka (speed, way), the anim
//   __elmhood.chat()         the chat: which one we are in (0: none) and who is, what the prompt offers,
//                            its lines [from, text], and what hangs over player `id`'s head: said(id)
//   __elmhood.golf()         disc golf (discgolf/): the round's card, the disc in hand, ready to throw, the meter,
//                            and my disc in the air ({ x, y, z, phase } or null)
//   __elmhood.games()        the games the server lists, mine (-1: none), and the "back in the game" line after a reload
//   __elmhood.court()        the team match we play (court/session.ts): its game, our seat, who sits where and is
//                            here, the newest step heard, the phase, whether the end screen shows
//   __elmhood.play(a, board, game, target) a game action (play, open, host, join, leave, side ...), as the
//                            games' buttons send it
//   __elmhood.lifts()        the lifts found (lift/): id, the car's floor y, what it does (idle, opening, open,
//                            closing, moving, remote), how open its doors are, the stop, solid near us
//   __elmhood.perf()         counts what frames draw, by what draws it: start(), then stop() (perf.ts)
//   __elmhood.skyDue()       the sky's image-based light is still another hour's or weather's: it is to be baked again
//   __elmhood.halls()        the rooms found so far: [id, the middle of its floor, the spot before its way in or null]
//   __elmhood.draw(on)       draw frames (default) or not: everything else runs as before. Software
//                            WebGL draws the town at about a frame a second; the check only needs
//                            pictures from one page, and runs the rest without drawing
import { gym, now as gymNow } from './gym/state.ts';
import { solidLater } from './physics/later.ts';
import { poolProbe } from './pool/Pool.tsx';
import { shuffleProbe } from './shuffle/Shuffle.tsx';
import { basketProbe } from './basket/Basket.tsx';
import { bowlingProbe } from './bowling/Bowling.tsx';
import { bouleProbe } from './boule/Boule.tsx';
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { fjall, fjallProbe } from './fjallet/state.ts';
import { flyg, flygPress, flygProbe } from './flyg/state.ts';
import { bmx, bmxPress, bmxProbe } from './bmx/state.ts';
import { hud, me, travel, teleport } from './state.ts';
import { clientId, remotes, myLookCode, sendGame } from './net/net.ts';
import { avatarGroups } from './net/RemotePlayers.tsx';
import { backText, myGame, play } from './games/state.ts';
import { courtProbe } from './court/session.ts';
import type { GameAction } from '@elmhood/protocol';
import { barrierAt, tileId } from '@elmhood/protocol';
import { addTrain, serverNow } from './trains/timetable.ts';
import { closings, CROSSINGS } from './crossings/store.ts';
import { lampsAt } from './crossings/layout.ts';
import { currentPlans } from './trains/carPose.ts';
import { say } from './hud/say.ts';
import { doorsNear, ridePress, rideProbe, rideSay } from './trains/riding.ts';
import { poseAt, type Pose } from './trains/plan.ts';
import { at as atLine } from './world/rail/railData.ts';
import { traffic } from './traffic/store.ts';
import { debug, renderTime, stats } from './physics/loop.ts';
import { PROBE } from './physics/debug.ts';
import { drawing, probeHooks } from './probeFront.ts';
import { mapState, roster } from './map/store.ts';
import { mapProbe } from './map/Map.tsx';
import { redrawn } from './world/redraw.ts';
import { knownHalls } from './hall/Halls.tsx';
import { skyLight } from './sky/Sky.tsx';
import { heightAt } from './world/terrain.ts';
import { hudBoxes } from './hud/boxes.ts';
import { currentEvents, eventsData, eventsUi } from './events/store.ts';
import { historyUi, kioskSpot } from './hall/historyUi.ts';
import { wishes } from './hall/wishes.ts';
import { bikeProbe } from './bikes/Bikes.tsx';
import { PARKS, PLACES, built, isBoardId, making } from './skateboard/parks.ts';
import { away as bikeAway, riders as bikeRiders } from './bikes/store.ts';
import { boardUi } from './skateboard/ui.ts';
import { newFrame } from './buses/frame.ts';
import { backs, truckAt } from './refuse/state.ts';
import { mine as myTaxi, taxis } from './taxi/taxis.ts';
import { call as groupCall } from './friends/calls.ts';
import { taxiUi } from './taxi/ui.ts';
import { alongProbe } from './taxi/along.ts';
import { round as taxiRound } from './taxi/around.ts';
import { tripProbe } from './taxi/Trips.tsx';
import { rideViewProbe } from './rideview/rideCam.ts';
import { busProbe } from './buses/riding.ts';
import { boatProbe } from './boat/riding.ts';
import { skiBoats, skiUi } from './waterski/state.ts';
import { planeProbe } from './airplane/riding.ts';
import { balloonProbe } from './balloon/riding.ts';
import { konsertProbe } from './konsert/state.ts';
import { konsertDrawn } from './konsert/Konsert.tsx';
import { busSkipTo } from './buses/store.ts';
import { busSounds } from './buses/sound.ts';
import { bikeUi } from './bikes/ui.ts';
import { chat, speechOf } from './chat/store.ts';
import { radio, tune } from './radio/store.ts';
import { environment, setOverrides } from './sky/environment.ts';
import { folk, folkDrawn, state as folkState } from './townsfolk/state.ts';
import { radioPlayer } from './radio/Radio.tsx';
import { musicPlayer } from './music/Music.tsx';
import { music } from './music/store.ts';
import { ambienceProbe } from './ambience/Ambience.tsx';
import { folkProbe } from './folksound/FolkSounds.tsx';
import { folk as folkSound } from './folksound/manifest.ts';
import { folkNear } from './folksound/near.ts';
import { pretend, placeTime } from './places/store.ts';
import { tagProbe } from './places/PlaceTag.tsx';
import { shopProbe } from './places/Shops.tsx';
import { routineProbe } from './places/Routine.tsx';
import { voiceHud } from './voice/mic.ts';
import { makePerf } from './perf.ts';
import { now as meterNow } from './meter/meter.ts';
import { view } from './hud/view.ts';
import { pin, type Pin } from './player/pin.ts';
import { glideUi, skyJump } from './glide/ui.ts';
import { seatsOnOffer, seatUi } from './seats/state.ts';
import { sitting } from './seats/sitting.ts';
import { elljus } from './elljus/state.ts';
import { snowmen } from './snowmen/state.ts';
import { RINKS, skating } from './skating/state.ts';
import { sledding } from './sledding/state.ts';
import { pets } from './pets/state.ts';
import { trampUi } from './trampoline/state.ts';
import { playingHere } from './playing/tileGrounds.ts';
import { gardenersHere } from './townsfolk/tileYards.ts';
import { liveSquirrels } from './wildlife/squirrels.ts';
import { liveFowl } from './wildlife/waterfowl.ts';
import { catsHere } from './wildlife/tileCats.ts';
import { offer, tameUi } from './wildlife/tame.ts';
import { allMats } from './trampoline/mats.ts';
import { lake, lakeTemp, swimUi } from './swim/state.ts';
import { liftProbe } from './lift/Lifts.tsx';
import { golf, golfMode, round } from './discgolf/store.ts';
import { local as golfLocal } from './discgolf/throw.ts';
import type { Camera, Scene, WebGLRenderer } from 'three';
import { light, waterAt } from './world/light/state.ts';
import { lakesOfTile } from './world/water/townWater.ts';
import type { CarPose } from '@elmhood/traffic';
import { playing } from './input/playing.ts';

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Counts what frames draw (perf.ts), for the mounted canvas. */
let perf: ReturnType<typeof makePerf> | null = null;
/** The mounted canvas's renderer, for `programs`. */
let renderer: WebGLRenderer | null = null;

/** In the canvas when the probe is on: lets `draw(false)` skip the renderer's draw call (the
 *  frame loop calls gl.render once a frame after every useFrame). */
export const ProbeDraw = component((ctx) => {
    const three = useThree(), gl = three.gl!;
    const render = gl.render;
    // only the town's own picture: what else renders (the sky's image-based light is baked through
    // gl.render too) would come out black, and stay so after draw(true)
    const others: typeof render = (scene, camera) => { if (scene !== three.scene) render.call(gl, scene, camera); };
    drawing.apply = () => { gl.render = drawing.on ? render : others; };
    drawing.apply();
    perf = makePerf(gl as unknown as WebGLRenderer, three.scene as unknown as Scene, () => three.camera as unknown as Camera);
    renderer = gl as unknown as WebGLRenderer;
    ctx.onUnmounted(() => { gl.render = render; drawing.apply = null; perf = null; renderer = null; });
    return () => null;
});

export function installProbe() {
    if (!PROBE) return;
    const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    Object.assign(probeHooks()!, {
        state: () => ({
            joined: hud.joined, connected: hud.connected, id: clientId(), players: hud.players,
            tilesLoaded: hud.tilesLoaded, lightShown: light.shown.size, travelling: !!travel.target, carry: hud.carry, fps: hud.fps,
        }),
        playing: () => playing.by,
        player: () => {
            const p = debug.player?.() as { p: { x: number; y: number; z: number } } | null | undefined;
            return p ? { x: r3(p.p.x), y: r3(p.p.y), z: r3(p.p.z), yaw: r3(me.yaw) } : null;
        },
        who: () => ({
            me: { pid: hud.pid, name: hud.onlineName, look: myLookCode() },
            others: [...remotes].filter(([, r]) => r.kind === 'player').map(([id, r]) => ({ id, pid: r.pid, name: r.name, look: r.look })),
        }),
        peers: () => [...remotes].filter(([, r]) => r.kind === 'player' && r.samples.length)
            .map(([id, r]) => { const e = r.samples[r.samples.length - 1].e; return [id, r3(e.x), r3(e.y), r3(e.z)]; }),
        serverNow,
        cars: (t?: number) => {
            const view = traffic.view;
            const out: number[][] = [];
            if (!view) return out;
            for (const id of view.cars.keys()) if (view.exact(id, t ?? serverNow(), pose)) out.push([id, pose.x, pose.z, pose.yaw, pose.v]);
            return out;
        },
        carsHeard: () => traffic.lastT,
        trains: (t?: number) => {
            const out: (string | number)[][] = [], q: Pose = { line: null as never, head: 0, v: 0, flipped: false }, o = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 };
            for (const p of currentPlans()) {
                if (!poseAt(p, t ?? serverNow(), q)) continue;
                const w = atLine(q.line, q.head, o);
                out.push([p.call.ident, p.call.product, Math.round(w.x), Math.round(w.z), Math.round(q.v * 10) / 10, q.stand ? 1 : 0]);
            }
            return out;
        },
        /** Riding a train (trains/riding.ts): the ride, the prompt, where it stops; `press` presses X. */
        trainRide: (press?: boolean) => { if (press) ridePress.main = true; return rideProbe(); },
        riders: () => [...remotes].flatMap(([id, r]) => {
            const a = r.samples[r.samples.length - 1]?.e.aboard, g = avatarGroups.get(id);
            return a ? [[id, a, g?.visible ? [r3(g.position.x), r3(g.position.y), r3(g.position.z)] : null] as const] : [];
        }),
        trainDoors: () => doorsNear(me.position.x, me.position.z),
        props: () => debug.props?.() ?? [],
        physics: () => ({ tickMs: stats.tickMs, ticks: stats.ticks, bodies: stats.bodies, waiting: solidLater.pending(), madeLater: solidLater.made, riding: solidLater.rider.on, speed: solidLater.rider.speed }),
        go: (x: number, z: number, yaw: number) => { teleport(x, z, yaw); },
        turn: (yaw: number) => { debug.turn?.(yaw); },
        look: (at: Pin | null) => { pin.at = at; },
        map: () => {
            const r = mapProbe.canvas?.getBoundingClientRect();
            return {
                open: mapState.open, hidden: mapState.hidden,
                roster: roster.players.map((p) => [p.id, p.name, p.x, p.z]),
                drawn: r ? mapProbe.dots.map((d) => [d.id, r3(r.left + d.sx), r3(r.top + d.sy)]) : [],
                /** the marks drawn (games, sights): id, where on the page, whether its name shows */
                marks: r ? mapProbe.marks.map((m) => [m.id, r3(r.left + m.sx), r3(r.top + m.sy), m.label] as const) : [],
                /** the buses drawn: their run, town, line and where on the page */
                buses: r ? mapProbe.buses.map((b) => [b.key, b.town, b.line, r3(r.left + b.sx), r3(r.top + b.sy)] as const) : [],
                /** what drawing the buses costs a frame (ms, smoothed) */
                busMs: r3(mapProbe.busMs),
            };
        },
        /** Where world (x, z) is on the open map, in CSS px from the page's corner (null while it is closed). */
        mapAt: (x: number, z: number) => {
            const r = mapProbe.canvas?.getBoundingClientRect(), p = mapProbe.at?.(x, z);
            return r && p && mapState.open ? [r3(r.left + p[0]), r3(r.top + p[1])] : null;
        },
        /** Light ground between the towns (world/light/): cells drawn, coming, failed, waiting for the line. */
        light: () => ({ shown: [...light.shown], coming: light.coming, failed: light.failed, waitingForLine: light.waitingForLine }),
        ground: (x: number, z: number) => heightAt(x, z),
        water: (x: number, z: number) => ({ level: waterAt(x, z), townLakes: !!lakesOfTile(tileId(Math.floor(x / 250), Math.floor(-z / 250))) }),
        hud: () => hudBoxes(),
        meter: (on: boolean, small = false) => { view.perf = on; view.perfSmall = small; },
        hitches: () => ({ count: meterNow.hitches, last: meterNow.last.map((h) => ({ ...h })) }),
        programs: () => (renderer?.info.programs ?? []).map((p) => [p.name, p.cacheKey, p.usedTimes] as const),
        /** A ride's note (zone B) for 4 s, as one shows while riding a train: for the HUD check. */
        rideNote: (text: string) => rideSay(text),
        /** The call's line as it is in a call with these: for the HUD check. */
        callWith: (names: string[]) => { Object.assign(groupCall, names.length ? { id: 1, members: names.map((_, i) => -2 - i), names } : { id: -1, members: [], names: [] }); },
        say: (text: string) => say(text),
        history: () => ({ kiosk: kioskSpot.at, near: historyUi.near, open: historyUi.open, card: historyUi.card, sel: historyUi.sel, count: wishes.all.length, fresh: wishes.news.length, shown: document.querySelectorAll('.hi .hi-card').length }),
        events: () => ({ near: eventsUi.near, open: eventsUi.open, drawn: eventsUi.drawn, source: eventsData.source, count: currentEvents().length }),
        places: (t?: { day: number; min: number } | null) => {
            if (t !== undefined) pretend.time = t;
            return { time: { ...placeTime() }, near: shopProbe.near.map((p) => ({ ...p, door: shopProbe.door(p.id) })), tag: tagProbe.text, routine: { ...routineProbe } };
        },
        chat: () => ({ id: chat.mine?.id ?? 0, members: [...chat.mine?.members ?? []], offer: chat.offer?.kind ?? '', unread: chat.unread, lines: chat.lines.map((l) => [l.from, l.text]) }),
        bikes: () => ({ ...bikeProbe(), prompt: bikeUi.prompt }),
        refuse: () => { const f = newFrame(); return truckAt(serverNow(), f) ? { ...f, backs: backs(f) } : null; },
        taxi: () => { const { list, n } = taxis(performance.now()); return { mine: { ...myTaxi }, ui: { ...taxiUi }, all: list.slice(0, n).map((t) => ({ ...t })), trip: tripProbe.run?.probe() ?? null, along: alongProbe(), who: taxiRound.who.slice(0, taxiRound.n).map((w) => ({ ...w })) }; },
        pool: () => poolProbe(),
        shuffle: () => shuffleProbe(),
        basket: () => basketProbe(),
        bowling: () => bowlingProbe(),
        boule: () => bouleProbe(),
        bus: busProbe,
        boat: boatProbe,
        waterski: () => ({ ...skiUi, anim: me.anim, boats: skiBoats.map((b) => ({ ...b })) }),
        airplane: planeProbe,
        balloon: balloonProbe,
        konsert: () => ({ ...konsertProbe(), stage: konsertDrawn.stage, band: !!konsertDrawn.band, sound: konsertDrawn.sound?.probe() ?? null }),
        busSkipTo,
        /** the view from outside the bus or train one sits in: offered, on, where the camera is */
        rideView: rideViewProbe,
        busSound: () => busSounds.probe(),
        lifts: () => liftProbe(),
        glide: (fall?: number, up = 0) => { if (fall !== undefined) Object.assign(skyJump, { go: true, yaw: fall, up }); return { ...glideUi }; },
        seats: () => ({ act: seatUi.act, seat: sitting.seat?.key ?? '', near: sitting.near, why: sitting.why, anim: me.anim, others: [...remotes.values()].map((r) => r.samples[r.samples.length - 1]?.e.seat ?? '').filter(Boolean), offered: seatsOnOffer().map((q) => ({ key: q.key, x: q.x, y: q.y, z: q.z, h: q.h, yaw: q.yaw })) }),
        elljus: () => ({ ...elljus, anim: me.anim }),
        snowmen: () => ({ on: snowmen.on, aim: snowmen.aim, near: snowmen.items.slice(0, snowmen.n).map((s) => [s.key, Math.round(s.x), Math.round(s.z), Math.round(s.d), Math.round(s.yaw * 100) / 100]), thrown: snowmen.thrown, hits: snowmen.hits }),
        skating: () => ({ ...skating, anim: me.anim, rinks: RINKS.map((r) => r.id) }),
        skate: () => ({ parks: PARKS.map((p) => p.id), made: [...built.keys()], makingMs: making.ms, prompt: boardUi.prompt, riding: boardUi.riding, carrying: boardUi.carrying, kind: boardUi.kind, anim: me.anim, mine: bikeProbe().mine, places: [...PLACES.values()].map((p) => [p.id, p.kind, p.x, p.z]),
            // the others on boards as we see them: [id, anim, their board, x, y, z]; boards lying loose: [id, x, y, z]
            others: [...remotes].flatMap(([id, r]) => { const e = r.samples[r.samples.length - 1]?.e; const bd = bikeRiders.get(id); return e && isBoardId(bd) ? [[id, e.anim, bd, r3(e.x), r3(e.y), r3(e.z)]] : []; }),
            loose: [...bikeAway.values()].filter((b) => isBoardId(b.id) && !b.rider && !b.slot).map((b) => [b.id, r3(b.x), r3(b.y), r3(b.z)]) }),
        flyg: (go?: boolean) => { if (go) flygPress.pressed = true; return { open: flyg.open, prompt: flyg.prompt, run: flygProbe.state() }; },
        bmx: (go?: boolean) => { if (go) bmxPress.pressed = true; return { open: bmx.open, prompt: bmx.prompt, run: bmxProbe.state() }; },
        fjallScene: () => fjallProbe.scene,
        fjall: (g?: 'board' | 'ski') => { if (g && fjallProbe.start) fjallProbe.start(g); return { open: fjall.open, prompt: fjall.prompt, run: fjallProbe.state() }; },
        sled: () => ({ snow: sledding.snow, on: !!sledding.sled, speed: sledding.sled ? Math.hypot(sledding.sled.vx, sledding.sled.vz) : 0, yaw: sledding.sled?.yaw ?? null, anim: me.anim }),
        pets: () => ({ drawn: pets.drawn, near: [...(pets.all ?? [])].map(([id, { kind, f, d }]) => ({ id, kind, x: f.x, y: f.y, z: f.z, yaw: f.yaw, v: f.v, sit: f.sit, glad: f.glad, here: f.here, d })) }),
        gym: () => ({ near: gym.near, on: gym.on, run: gymNow.run, anim: me.anim }),
        tramp: () => ({ ...trampUi, anim: me.anim, near: [...allMats()].map((m) => ({ ...m, d: Math.hypot(m.x - me.position.x, m.z - me.position.z) })).sort((a, b) => a.d - b.d).slice(0, 5) }),
        swim: () => ({ ...swimUi, anim: me.anim, y: me.position.y, level: lake.level(me.position.x, me.position.z, me.position.y), ground: lake.ground(me.position.x, me.position.z, me.position.y), temp: lakeTemp() }),
        children: () => [...playingHere].map(([key, at]) => ({ key, ...at })),
        gardeners: () => [...gardenersHere.values()].map(({ o, ...at }) => ({ key: o.key, work: o.work, ...at })),
        cats: () => [...catsHere].map(([h, { cat: c, where }]) => ({ id: h.id, where, x: c.x, z: c.z, yaw: c.yaw, v: c.v, sit: c.sit, paw: c.paw, spots: h.spots })),
        squirrels: () => [...liveSquirrels.values()].flat(),
        fowl: () => [...liveFowl.values()].filter((f) => !!f),
        moose: () => ({ prompt: tameUi.prompt, ...offer, anim: me.anim }),
        golf: () => {
            const d = golfLocal.disc;
            return { card: golf.card, disc: golf.disc, ready: golf.ready, charging: golf.charging, power: golf.power, tilt: golf.tilt, toLie: golf.toLie, note: golf.note, mode: golfMode(), way: { ...golf.way }, result: round.result ? { title: round.result.title, rows: round.result.kind === 'hole' ? round.result.rows.length : 0 } : null, flying: d && { x: d.x, y: d.y, z: d.z, phase: d.phase } };
        },
        games: () => ({ games: play.games, mine: myGame()?.id ?? -1, back: backText() }),
        court: () => courtProbe(),
        play: (action: GameAction, board?: string, game?: number, target?: number) => { sendGame(action, game, target, board); },
        said: (id: number) => speechOf(id, performance.now()),
        perf: () => perf,
        redrawn: () => ({ ...redrawn }),
        halls: () => knownHalls.map((h) => ({ id: h.id, x: r3(h.floor.reduce((t, p) => t + p[0], 0) / h.floor.length), z: r3(h.floor.reduce((t, p) => t + p[1], 0) / h.floor.length), out: h.out ?? null })),
        radio: () => {
            const p = radioPlayer.current();
            return { station: radio.station, blocked: radio.blocked, loaded: !!radio.manifest, src: p?.src ?? null, at: p?.at ?? null, started: radioPlayer.started(), pos: radioPlayer.position(), t: serverNow() };
        },
        music: () => ({ tracks: music.tracks.length, song: music.queue.current, playing: music.playing, pos: music.pos, list: music.queue.list, shuffle: music.queue.shuffle, repeat: music.queue.repeat, upNext: [...music.queue.upNext], el: musicPlayer.state() }),
        voice: () => ({ on: voiceHud.on, mic: voiceHud.mic, talking: voiceHud.talking }),
        environment: () => ({ ...environment }),
        crossings: () => {
            const t = renderTime() ?? serverNow(), all = closings(t);
            return CROSSINGS.map((c) => ({ id: c.id, down: barrierAt(all, c.id, t), ...lampsAt(all, c.id, t), next: all.filter((o) => o.id === c.id && o.up > t).map((o) => [o.warn, o.down, o.from, o.to, o.up].map((v) => v - t)) }));
        },
        addTrain,
        sky: (q: string) => setOverrides(q),
        /** the image-based light is still another sky's (it is baked every 3 s at most) */
        skyDue: () => skyLight.due(),
        tune: (id: string) => tune(id),
        ambience: () => {
            const a = ambienceProbe.engine;
            return { running: !!a?.alive, volume: a?.volume ?? 0, target: a?.target ?? 0, layers: a?.layers ?? [], moving: a?.moving ?? 0, shots: a?.shots ?? 0 };
        },
        folkAt: (ms: number | null) => { folkState.off = ms === null; folkState.fixed = ms; },
        folk: (t?: number) => folk(t),
        folkDrawn: () => folkDrawn(),
        townsound: () => {
            const o = folkProbe.out;
            return { loaded: !!folkSound.manifest, near: folkNear.n, said: folkProbe.said, played: o?.played ?? 0, last: o?.last ?? [], loops: o?.looping ?? [] };
        },
    });
}
