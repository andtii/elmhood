// The local player: a capsule moved by Rapier's kinematic character controller, with
// third-person / first-person camera, pointer-lock mouse look, and a fly mode for exploring.
//
// Steering: W (stick up) walks forward, A/D (stick sideways), the mouse and touch drags turn.
// In third person S turns the player round to walk back, and the camera swings in behind, so it
// is always behind the way you are walking; in first person S steps backwards.
//
// Physics (docs/design/physics.md): the body moves once per fixed tick of the physics loop
// (physics/loop.ts), after the world has stepped, with the motor in physics/motor.ts: momentum,
// gravity, jumps, landings and sliding on steep ground. It rides on carriers (train cars) and
// is pushed out of their way. Frames draw it interpolated between the last two ticks.
import { hands as playsBy } from '../input/playing.ts';
import { component } from 'sigx';
import { useThree, useActionMap, usePointerLock } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { useRapier } from '@sigx/three-rapier';
import { Group, Vector3, type PerspectiveCamera } from 'three';
import { breath } from '../world/breath.ts';
import { hud, me, savePosition, savedOutside, teleport, travel } from '../state.ts';
import { floorOver, heightAt, raised, standAt } from '../world/terrain.ts';
import { atEdge, slideAlong } from '../world/light/edge.ts';
import { deepAt, shoreNear, waterAt } from '../world/light/state.ts';
import { pastBorder, pastBy } from '../world/border.ts';
import { onStrand } from '../strand/place.ts';
import { strand, strandLook, strandPress } from '../strand/state.ts';
import { sayNoGround } from '../world/light/NoGround.tsx';
import { stands } from '../start/standing.ts';
const deep = (x: number, z: number) => deepAt(x, z, heightAt);
/** How deep the water stands at (x, z) (0: none). */
const depthAt = (x: number, z: number) => { const l = waterAt(x, z), g = heightAt(x, z); return l == null || g == null ? 0 : l - g; };
/** Where nobody goes on a bicycle, nor on foot during a game (else one swims there: swim/): deep water, and past the kommun's border (how far in: the water's depth, the metres outside). */
const closed = (x: number, z: number) => pastBorder(x, z) || deep(x, z);
const closedBy = (x: number, z: number) => (pastBorder(x, z) ? 1000 + pastBy(x, z) : depthAt(x, z));
/** On foot, when one may swim: only the border. */
const closedDry = (x: number, z: number) => pastBorder(x, z);
/** Stopped at (x, z) on the way (vx, vz): at the border it is said. */
const sayBorder = (x: number, z: number, vx: number, vz: number) => { const l = Math.hypot(vx, vz) || 1; if (!onStrand(x, z) && pastBorder(x + (vx / l) * 2, z + (vz / l) * 2)) sayNoGround('border'); };
import { loadedHalls } from '../hall/found.ts';
import { floorBelow } from '../hall/geom.ts';
import { landJump } from './landJump.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { lookTo, mouths } from '../voice/mouths.ts';
import { DEFAULT_LOOK, savedLook } from '../kuller/look.ts';
import { costumeOf } from '../kuller/costume.ts';
import { wornCostume } from '../adventure/wear.ts';
import { creator } from '../kuller/creatorState.ts';
import { clientId } from '../net/net.ts';
import { busy, counting, isWaitingHost, play, playing } from '../games/state.ts';
import { teeFacing } from '../discgolf/lie.ts';
import { golf, golfAiming } from '../discgolf/store.ts';
import { makeGlow } from '../games/glow.ts';
import { emoteSeconds, takePicked, toggleWheel, type EmoteId } from '../emotes/state.ts';
import { touch } from '../touch/input.ts';
import { onTick, alpha, clock, debug } from '../physics/loop.ts';
import { PROBE } from '../physics/debug.ts';
import { RiddenBike } from '../bikes/model.ts';
import { cycleTick } from '../bikes/cycle.ts';
import { bankOf, BikeFeel, lensOf } from '../bikes/feel.ts';
import { boundAim, type Ride } from '../bikes/ride.ts';
import { bikes, freeSlot, leave, nearestBike, take } from '../bikes/store.ts';
import { leftAt } from '../bikes/headway.ts';
import { bikeUi } from '../bikes/ui.ts';
import { CAR, Car, type Wheel } from '../taxi/car.ts';
import { look as lookRound, round } from '../taxi/around.ts';
import { mine as myTaxi, outOf, rankEmpty, SPECS, taxiNear, type CarKind } from '../taxi/taxis.ts';
import { RANK, bayOf } from '../taxi/rank.ts';
import { cardUp, taxiPress, taxiUi } from '../taxi/ui.ts';
import { alongStep, answerAsks, askIn, askOut, atTheWheel, drivenTaxi, lettingOut, onSeat as onTaxiSeat, promptBy, ridesTaxi, showFriends } from '../taxi/along.ts';
import { feel } from '../monster/feel.ts';
import { ringStops } from '../monster/track.ts';
import { say } from '../hud/say.ts';
import { touchProp, type Prop } from '../physics/props/registry.ts';
import { hands } from '../physics/props/hands.ts';
import { BIKE_REACH, DRIVE_ANIM, FARE_ANIM, RUN_SPEED, WALK_SPEED, wrapAngle } from '@elmhood/protocol';
import { PlayerBody, FOOT } from '../physics/playerBody.ts';
import * as movers from '../physics/movers.ts';
import { toggleMic, voiceHud } from '../voice/mic.ts';
import { showTalking } from '../voice/talkIndicator.ts';
import { mapState, mapToggle } from '../map/store.ts';
import { obstaclesAt } from '../map/landingTiles.ts';
import { besideSpot, landingSpot } from '../map/landing.ts';
import { closePanel, isOpen, openPanel, togglePanel } from '../hud/panels.ts';
import { gameNow } from '../games/gameScreen.ts';
import { mayFly } from '../account/members.ts';
import { eventsUi } from '../events/store.ts';
import { hub } from '../games/hub.ts';
import { lobbyScreen } from '../games/lobbyScreen.ts';
import { eventsKey } from '../events/actions.ts';
import { historyKey, historyUi } from '../hall/historyUi.ts';
import { pin, pinCamera } from './pin.ts';
import { followDisc } from '../discgolf/follow.ts';
import { Pilot } from '../glide/pilot.ts';
import { busCam, busStep, ride as busRide } from '../buses/riding.ts';
import { boatNear, boatStep, onBoat, STILL_DECK } from '../boat/riding.ts';
import { balloonNear, balloonStep, inBasket } from '../balloon/riding.ts';
import { inPlane, planeCam, planeNear, planeStep } from '../airplane/riding.ts';
import { letGo, ridden as aboardOf, seated as seatedIn } from '../vehicles/rider.ts';
import { vehiclePress, vehicleUi } from '../vehicles/ui.ts';
import { onTrain, ridePress, rideUi, trainRide, trainStep } from '../trains/riding.ts';
import { rideCam, rideTurn, rideViewPress, rideViewTick } from '../rideview/rideCam.ts';
import { asked, rideView } from '../rideview/state.ts';
import { SHOULDER, swing, tooClose, towards, type Aside } from '../rideview/orbit.ts';
import { ARM, heldOut } from '../selfie/frame.ts';
import { closeSelfie, openSelfie, phone, savePicture, selfie, shoot } from '../selfie/state.ts';
import { cameraWay, shoulderWay } from '../world/ground/groundRay.ts';
import { seeTick } from '../world/seeThrough.ts';
import { togglePhoto, view as hudView } from '../hud/view.ts';
import { myTurn, seatBeside, setTurn, whose, xTap, xTurn, type XWays } from '../hud/xTurn.ts';
import { solidLater } from '../physics/later.ts';
import { onToy } from '../swings/figure.ts';
import { getUp, seatStep, sitting, type SeatWorld } from '../seats/sitting.ts';
import { seatPress } from '../seats/state.ts';
import { otherOn } from '../seats/others.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { GearRig } from '../glide/gear.ts';
import { glideUi, skyJump } from '../glide/ui.ts';
import { windFor } from '../glide/sound.ts';
import { mini, miniMove, miniPress, miniSummer } from '../minigolf/store.ts';
import { pool, poolPress } from '../pool/store.ts';
import { poolCamera } from '../pool/Pool.tsx';
import { tableSight } from '../games/sight.ts';
import { shuf, shufPress } from '../shuffle/store.ts';
import { shuffleCamera } from '../shuffle/Shuffle.tsx';
import { bk, bkPress } from '../basket/store.ts';
import { bowl, bowlPress } from '../bowling/store.ts';
import { bowlingCamera } from '../bowling/Bowling.tsx';
import { boule, boulePress } from '../boule/store.ts';
import { bouleCamera } from '../boule/Boule.tsx';
import { arcadePress, arcadeUi } from '../arcade/store.ts';
import { court } from '../court/session.ts';
import { bad } from '../badminton/session.ts';
import { live3 } from '../basketmatch/session.ts';
import { courtCam } from '../court/Court.tsx';
import { pingis } from '../pingis/session.ts';
import { elljus, trackTick } from '../elljus/state.ts';
import { skateTick, skating } from '../skating/state.ts';
import { SKATE, SKATE_FAST, skateGlide } from '../skating/rink.ts';
import { glide, speedFor } from '../elljus/track.ts';
import { Skater } from '../skateboard/skater.ts';
import { designOf } from '../skateboard/model.ts';
import { boardKindOf } from '../skateboard/parks.ts';
import { boardPress, boardUi, type BoardPrompt } from '../skateboard/ui.ts';
import { BOARDS, type BoardKind } from '../skateboard/kinds.ts';
import { isAfoot } from './afoot.ts';
import { followTick } from '../follow/state.ts';
import { townFov } from '../mobile/portrait.ts';
import { CAR_SCREEN, TOUCH } from '../device.ts';
import { Jumper, roomBehind } from '../trampoline/jumper.ts';
import { othersOn } from '../trampoline/others.ts';
import { trampPress, trampUi } from '../trampoline/state.ts';
import { stickTrick, type Trick } from '../trampoline/tricks.ts';
import { Swimmer } from '../swim/swimmer.ts';
import { WaterSkier } from '../waterski/skier.ts';
import { isWaterski } from '../waterski/anim.ts';
import { remotes } from '../net/net.ts';
import { serverNow } from '../net/clock.ts';
import { skiPress, skiUi } from '../waterski/state.ts';
import { coldSki, WETSUIT } from '../waterski/wear.ts';
import { AIR, immersion } from '../swim/dive.ts';
import { entry, atBath, lake, lakeTemp, poolAt, swimLines, swimUi } from '../swim/state.ts';
import { COLD, SWIM, SWIM_FAST, isSwim, wadePace } from '../swim/rules.ts';
import { ASK, endOffer, offer, startOffer, tamePress, tameUi, turned } from '../wildlife/tame.ts';
import { DARK, headlamps, shine, toggleFlashlight } from '../flashlight/state.ts';
import { reflexFrom } from '../sky/reflex.ts';
import { light } from '../sky/materials.ts';
import { torch, torchWay } from '../sky/worldShading.ts';
import { sledding, sledTick } from '../sledding/state.ts';
import { goingDown, onHill, ON_AFTER, sitDown, sledStep, slopeAt, stopped } from '../sledding/sled.ts';
import { linbana, linbanaUi, towersOf } from '../paradis/state.ts';
import { graffiti, openWall } from '../graffiti/state.ts';
import { atWall } from '../graffiti/wall.ts';
import { fiske, fiskePress, fishTick, startFishing, stopFishing } from '../fiske/state.ts';
import { spotAt } from '../fiske/spots.ts';
import { grill, lightFire } from '../grill/state.ts';
import { gym, gymAnim, gymHold, gymPress, gymTick, gymYaw, startGym, stopGym } from '../gym/state.ts';
import { nearGym } from '../gym/place.ts';
import { takeWish } from '../gym/wish.ts';
import { gymCamera } from '../gym/camera.ts';
import { danceAlong, konsert, konsertTick } from '../konsert/state.ts';
import { fjall, fjallPress } from '../fjallet/state.ts';
import { flyg, flygPress } from '../flyg/state.ts';
import { atPortal as atFlyg, inPortal as inFlyg } from '../flyg/portal.ts';
import { bmx as factory, bmxPress } from '../bmx/state.ts';
import { atPortal as atBmx, inPortal as inBmx } from '../bmx/portal.ts';
import { atPortal, inPortal } from '../paradis/portal.ts';
import { LIFTS, atBoarding, atTopBoarding, getOffAt, getOffBelow, rideSeat, rideStep } from '../paradis/lift.ts';
import { useActions } from '../input/actions.ts';
import { TOWN } from '../input/buttons.ts';
import { steerStick } from '../input/pad.ts';
import { pressSecond } from '../input/second.ts';

const COLD_AFTER = 9;      // s standing still before blowing into the hands
const BLOW_TIME = 2.6;     // s
const WALK = WALK_SPEED, RUN = RUN_SPEED, FLY = 35;
const EYE = 1.62, CAM_DIST = 4.5, CAM_UP = 2.0;
const SEATED_EYE = 0.32;   // m: how much lower one looks from a seat in a room (seats/), a bus or a train
const TURN = 2.6;          // rad/s: A/D or the stick held fully sideways
const TURN_AROUND = 7;     // rad/s: S in third person turns the player round at this rate
const CAM_FOLLOW = 6;      // 1/s: how fast the third-person camera swings in behind
const SKI_DIST = 6.2;   // m: the camera behind somebody on water skis
const TRAMP_DIST = 5.8, TRAMP_CALM = 0.6;   // m: the camera behind somebody on a trampoline, and how much of the bouncing it leaves out
const BIKE_DIST = 4.7, BIKE_OVER = -0.45;     // m: the camera behind somebody cycling, and how much lower than behind a walker
const CAR_DIST = 8.2, CAR_OVER = 0.9;   // m: the camera behind a taxi, and how much higher
const TRUCK_DIST = 11, TRUCK_OVER = 2.2, TRUCK_EYE = 2.5;   // ...behind a monster truck (monster/), and its driver's eyes
const STEER = 0.55;        // rad: A/D or the stick, how far aside you look and the bicycle turns
const GLIDE_STEER = 0.6;   // rad: the same under a parachute or on wings
// a prop we may move: ours on the network, or nobody's (offline)
const ours = (p: Prop) => p.net.owner === 0 || p.net.owner === clientId();

/** How fast the controller's right stick turns and lifts the look (rad a second), all the way out. */
const PAD_TURN = 2.8, PAD_LIFT = 1.7;

export const Player = component((ctx) => {
    const three = useThree();
    const rapier = useRapier();
    const R = rapier.rapier!, world = rapier.world!;
    const keys = useActionMap(
        { jump: ['Space'], run: ['ShiftLeft', 'ShiftRight'], view: ['KeyV'], fly: ['KeyF'], down: ['KeyC', 'ControlLeft'], wave: ['KeyG'], grab: ['KeyR'], events: ['KeyO'], bike: ['KeyX'], bus2: ['KeyZ'], torch: ['KeyQ'], flick: [], hold: [], map: [], menu: [], selfie: [], emotes: [], mic: [] },   // (the last ones have only a button)
        {
            axes: {
                forward: { neg: ['KeyS', 'ArrowDown'], pos: ['KeyW', 'ArrowUp'] },
                strafe: { neg: ['KeyA', 'ArrowLeft'], pos: ['KeyD', 'ArrowRight'] },
            },
        },
    );
    const input = useActions(keys, TOWN);
    const canvas = three.gl!.domElement as HTMLCanvasElement;
    const lock = usePointerLock({ target: canvas });
    // mouse look uses pointer lock (not on a car's screen, whose finger may come as a mouse); touches look by dragging (touch/TouchControls.tsx)
    let lastPointer = 'mouse';
    const onPointer = (e: PointerEvent) => { lastPointer = e.pointerType; };
    const onClick = () => { if (lastPointer === 'mouse' && !CAR_SCREEN && !lock.isLocked.value && !mini.playing && !golfAiming()) lock.lock(); };
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('click', onClick);
    const onWheel = (e: WheelEvent) => { if (rideView.on) asked.zoom *= Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0015); };
    canvas.addEventListener('wheel', onWheel, { passive: true });

    let dress = wornCostume();   // an armour of Liatorp Adventures or hjältedagen (adventure/wear.ts), or ''
    function* seenPlayers() { for (const g of avatarGroups.values()) if (g.visible) yield g.position; }
    const mine = () => makeKullerAvatar(savedLook() ?? DEFAULT_LOOK, undefined, 0.42, false, costumeOf(dress));
    let avatar = mine(), lookVersion = creator.version;
    let gesture: EmoteId = 'wave', gestureLeft = 0, stillFor = 0, blowLeft = 0;
    let glow: ReturnType<typeof makeGlow> | null = null;
    let body: PlayerBody | null = null;
    // Vattentornet (glide/): the lift, the gear from its roof and flying with it
    const pilot = new Pilot(R, world, waterAt), rig = new GearRig();
    const stick = { ahead: 0, aim: 0, pull: false };
    // on a board (skateboard/): a skateboard, a longboard or a kick scooter from a park's rack
    const sk = new Skater();
    let floorsSeen = 0;
    // on a trampoline (trampoline/)
    const tramp = new Jumper(othersOn), bounceIn = { press: false, held: false, trick: null as Trick | null };
    let calm = 0, matY = 0, boatLift = 0;
    const sway = { x: 0, y: 0, z: 0, k: 0 };
    // in the water (swim/)
    const swimmer = new Swimmer();
    // on water skis (waterski/)
    const skier = new WaterSkier(), skiIn = { steer: 0, fast: false, jump: false, trick: null as Trick | null, most: Infinity };
    const inWay: { x: number; z: number }[] = [];
    const dressNow = () => (swimUi.suit || skier.ski && coldSki(skier.ski.anim) ? WETSUIT : wornCostume());
    let swum = 0;

    // what the frames ask of the next ticks (input is read per frame, consumed per tick)
    const seatWorld: SeatWorld = { can: false, offer: false, walk: 0, taken: otherOn };
    const intent = { ahead: 0, run: false, jump: false, up: false, down: false, frozen: false };
    let pitch = -0.15, flying = false, saveIn = 1, skiGlide = 0;
    // on a pulka (sledding/): how long we have walked down a sledding hill, and a pause after getting up
    let downFor = 0, upFor = 0;
    let wasAiming = false, stopAtLie = false;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const bikeFeel = new BikeFeel();
    let bank = 0;   // rad: the picture leaning along into a bend on two wheels
    let chase = 0, boardLens = 0, lipView = 0, truckView = 0;
    let camYaw = me.yaw, turnLeft = 0, backHeld = false, dip = 0;
    const fwd = new Vector3(), camTarget = new Vector3(), drawn = new Vector3(), camOut = new Vector3(), middle = new Vector3();
    /** how far out the third-person camera is now: pulled in before a wall (m) */
    let camNow = CAM_DIST, close = false, airFar = 0;
    /** the camera swung round from behind a corner while one stands (rideview/orbit.ts), and where one stood and looked last */
    const aside: Aside = { t: 0, to: 0, now: 0 }, stood = { x: 0, z: 0, yaw: 0, pitch: 0 };
    const want = { x: 0, z: 0, jump: false }, swimIn = { vx: 0, vz: 0, dive: false, seconds: 0, playerId: 0, held: false, pitch: 0 };
    const turnBus = { set: NaN, add: 0 };

    // on a bicycle (bikes/): how it moves, which way we look (it turns there), and its drawing
    let ride: Ride | null = null, ridden: RiddenBike | null = null;
    // in a taxi (taxi/): `ride` is its going then, `ridden` nothing
    let car: Car | null = null, drove = 0;
    const wheel: Wheel = { ahead: 0, aim: 0, brake: false };
    /** As `frozen` was in the frame before. */
    let still = false;
    let aim = 0, steering = false, prevYaw = 0, camDist = CAM_DIST, lookIn = 0;
    /** Turns the player, or on a bicycle where they look. */
    const turnBy = (a: number) => { if (ride) aim = boundAim(aim + a, ride.yaw, car ? CAR : undefined); else if (sk.on) aim = sk.bound(aim + a); else if (pilot.flight) aim = pilot.bound(aim + a); else if (sledding.sled) aim = sledAim(aim + a); else me.yaw += a; };
    /** The mouse or a finger looks round (rad): the view from outside a bus or a train (rideview/), else the player. */
    const look = (side: number, up: number) => {
        if (rideTurn(side, up)) return;
        turnBy(side);
        pitch = Math.max(-1.4, Math.min(1.2, pitch + up));
    };
    /** On a pulka we look (and steer) at most this far from where it points. */
    const sledAim = (a: number) => sledding.sled ? sledding.sled.yaw + Math.max(-1.3, Math.min(1.3, wrapAngle(a - sledding.sled.yaw))) : a;
    /** On our own feet: free to take a bicycle, a board, a thing, a seat (afoot.ts). */
    const afoot = () => isAfoot({ flying, bicycle: !!ride, board: sk.on, gear: pilot.busy, pulka: !!sledding.sled, trampoline: !!tramp.on, swimming: swimmer.on, waterski: !!skier.ski, along: ridesTaxi() });
    /** Off the pulka, standing where it stopped. */
    const standUp = () => { if (sledding.sled) { me.yaw = sledding.sled.yaw; sledding.sled = null; upFor = 1.5; downFor = 0; } };
    pilot.onPlaced = (yaw) => { me.yaw = camYaw = aim = yaw; turnLeft = 0; pitch = -0.1; };
    const getOn = (b: PlayerBody, at: { id: number; x: number; y: number; z: number }) => {
        if (hands.held) hands.release(hands.held);
        take(at.id, at.x, at.y, at.z);
        ride = { v: Math.max(0, -b.motor.vx * Math.sin(me.yaw) - b.motor.vz * Math.cos(me.yaw)), yaw: me.yaw, rate: 0, stuck: 0 };
        aim = prevYaw = me.yaw; steering = false; turnLeft = 0;
        ridden = new RiddenBike(at.id);
        ridden.seat(avatar);
        b.cycling(true);
        bikeUi.riding = true;
    };
    /** Into the taxi here. */
    const getIn = (b: PlayerBody, at: { id: number; kind: CarKind; x: number; y: number; z: number; yaw: number }) => {
        if (hands.held) hands.release(hands.held);
        take(at.id, at.x, at.y, at.z);
        car = new Car(R, at.x, at.y, at.z, at.yaw, SPECS[at.kind]);
        myTaxi.kind = taxiUi.kind = at.kind;
        if (at.kind === 'taxi') atTheWheel();
        ride = car.ride;
        round.edge = (x, z, vx, vz) => { const no = atEdge(heightAt, x, z, vx, vz, closed, closedBy); if (no) sayBorder(x, z, vx, vz); if (no || at.kind !== 'monster') return no; const l = Math.hypot(vx, vz) || 1; return ringStops(x, z, vx / l, vz / l, SPECS.monster.halfLen); };
        aim = prevYaw = me.yaw = camYaw = at.yaw; steering = false; turnLeft = 0; drove = 0;
        b.reset();
        b.moveTo(at.x, at.y + FOOT, at.z, 1);
        b.moveTo(at.x, at.y + FOOT, at.z, 1);
        bikeUi.riding = true; taxiUi.driving = true;
        // out of the rank by itself: the others stand close before and behind it
        const bay = bayOf(at.id);
        if (bay && Math.hypot(bay.x - at.x, bay.z - at.z) < 1) car.pullOut(RANK.out, lookRound(at.x, at.z, at.yaw), b);
    };
    /** Out of it: it stands where it is, we beside it. */
    const getOut = (b: PlayerBody) => {
        const c = car!, to = outOf(b, c.x, c.y, c.z, c.ride.yaw, c.spec), yaw = c.ride.yaw;
        // left in the street it would stand in everybody's way: it drives back to the rank by itself
        lookRound(c.x, c.z, yaw, Infinity);
        leave(round.street ? bikes.mine : 0, c.x, c.y, c.z, yaw);
        if (round.street && drove > 5) say(myTaxi.kind === 'monster' ? 'Monstertrucken kör tillbaka till banan' : 'Taxin kör tillbaka till stationen');
        putOff();
        // (nowhere clear beside it: on its roof, and down from there)
        b.place(to?.x ?? c.x, to?.y ?? c.y + 1.6, to?.z ?? c.z);
        me.yaw = yaw;
    };
    /** Off the bicycle: `put` it in the stand here, or on its kickstand beside us. */
    const getOff = (b: PlayerBody, put = false) => {
        if (car) { getOut(b); return; }
        const { x, y, z } = b.curr, s = put ? freeSlot(x, y, z, BIKE_REACH) : null;
        if (s) leave(s.id, s.x, s.y, s.z, s.a);
        else {
            const at = leftAt(x, y, z, me.yaw);
            leave(0, at.x, y, at.z, me.yaw);
        }
        putOff();
    };
    /** Off it, whatever becomes of it. */
    const putOff = () => {
        ride = null;
        if (ridden) bikeFeel.stop();
        ridden?.unseat(); ridden = null;
        car = null; myTaxi.on = myTaxi.fare = false; taxiUi.driving = false; taxiUi.road = false; taxiUi.prompt = '';
        body?.cycling(false);
        bikeUi.riding = false; bikeUi.prompt = '';
    };
    bikes.putOff = () => { putOff(); sk.forget(body); };
    /** On the board we hold, from where we stand. */
    const onBoard = (b: PlayerBody) => {
        if (hands.held) hands.release(hands.held);
        sk.ride(b, me.yaw);
        aim = prevYaw = me.yaw; steering = false; turnLeft = 0;
    };
    /** X by a rack, a loose board or with one: the picker, take it, ride it, put it back, step off. */
    const boardKey = (b: PlayerBody): boolean => {
        if (sk.on) { sk.stepOff(b); return true; }
        if (sk.carrying) { if (boardUi.prompt === 'back') sk.putDown(b, me.yaw, false); else onBoard(b); return true; }
        if (bikes.mine || busy() || travel.target || !afoot()) return false;
        const { x, y, z } = b.curr, loose = sk.looseNear(x, y, z);
        if (loose) { if (hands.held) hands.release(hands.held); sk.takeBoard(b, loose.id, loose, avatar, me.yaw); aim = prevYaw = me.yaw; steering = false; return true; }
        if (sk.rackNear(x, z)) {
            boardUi.school = sk.schoolRack(x, z);
            const first = sk.choices(x, z)[0];
            boardUi.selected = first ? boardKindOf(first) : sk.kindsNear(x, z)[0] ?? 'skate';
            boardUi.design = first ? designOf(first) : 0;
            togglePanel('board'); return true;
        }
        return false;
    };
    /** The picker's choice: an available board of that finish in the rack. */
    const pickBoard = (b: PlayerBody, kind: BoardKind) => {
        closePanel('board');
        if (sk.has || bikes.mine || busy() || !afoot()) return;
        const at = sk.rackNear(b.curr.x, b.curr.z) && sk.choices(b.curr.x, b.curr.z).find(id => boardKindOf(id) === kind && designOf(id) === boardUi.design);
        if (!at) return;
        if (hands.held) hands.release(hands.held);
        sk.takeBoard(b, at, { x: b.curr.x, y: b.curr.y, z: b.curr.z }, avatar, me.yaw);   // the board comes to us
        if (boardPress.timed && sk.schoolRack(b.curr.x, b.curr.z)) sk.startRun();
        aim = prevYaw = me.yaw; steering = false; turnLeft = 0;
    };
    /** What X (and R) offer for boards here. */
    const boardPromptAt = (b: PlayerBody): BoardPrompt => {
        const { x, y, z } = b.curr;
        if (sk.on) return sk.speed < 2.5 ? 'off' : '';
        if (sk.carrying) return sk.freePlace(x, z) ? 'back' : 'ride';
        if (bikes.mine || !afoot() || busy() || travel.target || vehicleUi.riding || onTrain()) return '';
        if (sk.looseNear(x, y, z)) return 'take';
        return sk.rackNear(x, z) ? 'pick' : '';
    };
    /** X, the gamepad's RB or the prompt: on it, into the stand, or off it. */
    const bikeKey = (b: PlayerBody) => {
        // (not in the middle of a jump)
        if (car?.air) return;
        if (bikes.mine) { getOff(b, true); return; }
        if (ridesTaxi()) { askOut(); return; }
        if (busy() || travel.target || !afoot()) return;
        const { x, y, z } = b.curr, at = nearestBike(x, y, z, BIKE_REACH), theirs = at ? null : drivenTaxi(x, y, z), cab = at || theirs ? null : taxiNear(x, y, z);
        if (at) getOn(b, at);
        else if (theirs) { if (hands.held) hands.release(hands.held); askIn(theirs.id); }
        else if (cab) getIn(b, cab);
    };
    /** One at a machine or a game's table: a board under the arm is put down before it. */
    const machine = (at: () => unknown, press: { pressed: boolean }) => ({
        here: () => afoot() && at(),
        press: (b: PlayerBody) => { if (sk.carrying) sk.putDown(b, me.yaw, true); press.pressed = true; },
    });
    /** All that X can be, and what it does then; which one it is where two are within reach: X_ORDER in hud/xTurn.ts. */
    const ways: XWays<PlayerBody> = {
        train: { here: () => rideUi.main, press: () => { ridePress.main = true; } },             // at a train's door, on a train
        vehicle: { here: () => vehicleUi.main, press: () => { vehiclePress.main = true; } },     // at a bus's door or the boat's gate, aboard
        ski: { here: () => skiUi.prompt, press: () => { skiPress.pressed = true; } },            // out on water skis, or back to the jetty
        arcade: machine(() => arcadeUi.near, arcadePress),
        minigolf: machine(() => mini.prompt, miniPress),                                         // the stairs and the counter
        pool: machine(() => pool.prompt, poolPress),                                             // the cue
        shuffle: machine(() => shuf.prompt, shufPress),
        basket: machine(() => bk.prompt, bkPress),
        bowling: machine(() => bowl.prompt, bowlPress),                                          // the ball at a lane, the rack
        boule: machine(() => boule.away && boule.board, boulePress),                             // back to the court
        glide: {                                                                                 // Vattentornet's lift and rack
            here: () => (pilot.ride || glideUi.prompt) && !sk.on,
            press: (b) => {
                const can = !ride && !flying && !sledding.sled && !busy() && !travel.target;
                if (can && sk.carrying && afoot()) sk.putDown(b, me.yaw, true);
                if (hands.held) hands.release(hands.held);
                pilot.press(b, can);
            },
        },
        linbana: { here: () => !!linbana.prompt && !busy(), press: () => { linbana.pressed = true; } }, // Paradisbacken's chairlift
        board: { here: () => boardUi.prompt && boardUi.prompt !== 'ride', press: boardKey },
        bike: { here: () => bikeUi.prompt, press: bikeKey },
        taxi: { here: () => taxiUi.prompt, press: bikeKey },
        flyg: { here: () => flyg.prompt && !busy(), press: () => { flygPress.pressed = true; } }, // the portals
        bmx: { here: () => factory.prompt && !busy(), press: () => { bmxPress.pressed = true; } },
        fjall: { here: () => fjall.prompt && !busy(), press: () => { fjallPress.pressed = true; } },
        strand: { here: () => strand.prompt && !busy(), press: () => { strandPress.pressed = true; } },
        carried: { here: () => boardUi.prompt === 'ride', press: boardKey },                     // up on the board under the arm
        tramp: { here: () => trampUi.prompt, press: () => { trampPress.pressed = true; } },
        konsert: { here: () => konsert.prompt && afoot(), press: danceAlong },
        graffiti: { here: () => graffiti.prompt && afoot(), press: openWall },
        tame: { here: () => tameUi.prompt && afoot(), press: () => { tamePress.pressed = true; } }, // a twig for a moose
        fiske: { here: () => fiske.spot && !fiske.round && afoot(), press: () => { fiskePress.start = true; } }, // a jetty's end (fiske/)
        utegym: { here: () => gym.near && !gym.on && afoot(), press: () => { gymPress.start = true; } }, // the outdoor gym (gym/)
        grill: { here: () => grill.near && afoot(), press: lightFire },                           // a fireplace that doesn't burn (grill/)
    };
    /** What the prompt says. */
    const bikePrompt = (b: PlayerBody) => {
        const { x, y, z } = b.curr, v = ride ? Math.abs(ride.v) : 0;
        if (car) return '';
        if (ride) return v < 4 && freeSlot(x, y, z, BIKE_REACH) ? 'park' : v < 1.5 ? 'off' : '';
        return afoot() && !sk.has && !vehicleUi.riding && !onTrain() && !busy() && !travel.target && !hands.held && nearestBike(x, y, z, BIKE_REACH) ? 'take' : '';
    };

    /** What X does with a taxi here, when no bicycle is offered. */
    const taxiPrompt = (b: PlayerBody) => {
        const { x, y, z } = b.curr;
        if (car) return Math.abs(car.ride.v) < 0.5 && !car.pulling ? 'out' : '';
        if (ridesTaxi()) return 'off';
        if (!afoot() || sk.has || vehicleUi.riding || onTrain() || busy() || travel.target || hands.held) return '';
        const theirs = drivenTaxi(x, y, z);
        if (theirs) { const { prompt, who } = promptBy(theirs.id); if (taxiUi.who !== who) taxiUi.who = who; return prompt; }
        const cab = taxiNear(x, y, z), empty = cab ? '' : rankEmpty(x, z), kind = cab?.kind || empty;
        if (kind && taxiUi.kind !== kind) taxiUi.kind = kind;
        return cab ? 'in' : empty ? 'none' : '';
    };
    /** Back into the lane nearest, when there is room for it there. */
    const toRoad = (b: PlayerBody) => {
        const c = car!, on = round.on, y = on && standAt(on.x, on.z);
        if (!on || y == null || !c.fits(on.x, y, on.z, on.yaw, b)) return;
        for (let i = 0; i < round.n; i++) { const w = round.who[i]!; if (Math.hypot(w.x - on.x, w.z - on.z) < 6) return; }
        c.put(on.x, y, on.z, on.yaw);
        b.moveTo(c.x, c.y + FOOT, c.z, 1); b.moveTo(c.x, c.y + FOOT, c.z, 1);
        aim = prevYaw = me.yaw = camYaw = on.yaw; steering = false;
    };

    const spawn = () => {
        const h = standAt(me.position.x, me.position.z);
        if (h == null) return false;
        // a saved place in deep water (a lake between the towns): out onto the shore, as a jump lands (map/landing.ts)
        if (!travel.target && deep(me.position.x, me.position.z)) {
            const to = shoreNear(me.position.x, me.position.z, heightAt);
            if (to) { teleport(to[0], to[1], me.yaw, 'spot'); return false; }
        }
        body = new PlayerBody(R, world);
        body.onTouch = (col, v) => { touchProp(col.handle, v, clock.t / 1000); };
        body.place(me.position.x, h + 1.5, me.position.z);
        // told now that there is a town to see, not while it loads
        if (savedOutside) sayNoGround('saved');
        stands();
        return true;
    };

    const tick = (dt: number) => {
        if (!body && !spawn()) return;
        const b = body!;
        // in a train or a bus the land isn't solid until somebody can touch it (physics/later.ts)
        solidLater.ride(onTrain() || !!aboardOf(), b.curr.x, b.curr.z, rideView.on);
        // One can be there before a raised floor is (a rink's pad, a skatepark's slab, a jetty). Lift feet
        // through a newly arrived one once, before the next motor step.
        if (floorsSeen !== raised.version) {
            floorsSeen = raised.version;
            const { x, y, z } = b.curr, floor = floorOver(x, y, z);
            if (floor != null && (afoot() || sk.on)) b.place(x, floor, z);
        }
        // no jumping to addresses while a game is played (the server would refuse it too)
        if (travel.target && busy() && !travel.target.free) { travel.target = null; play.note = playing() ? 'Inga hopp under kurragömma' : 'Inga hopp under spelet'; openPanel('lekar'); return; }
        if (travel.target || miniMove.to) letGo(); // a jump takes one out of a bus, a boat, a balloon, a plane: whatever rides (vehicles/rider.ts)
        if (ride && (travel.target || busy())) getOff(b); // no bicycle comes along on a jump
        if (sk.has && (travel.target || busy())) sk.putDown(b, me.yaw, true); // nor a board
        if (sledding.sled && (travel.target || busy() || miniMove.to || flying)) standUp(); // nor the pulka
        if (tramp.on && (travel.target || busy() || miniMove.to || flying)) tramp.stop(); // nor the trampoline
        if (skier.ski && (travel.target || miniMove.to || flying)) skier.stop(); // nor the water skis
        else if (skier.ski && (busy() || skiPress.pressed)) { skiPress.pressed = false; skier.end(b); }
        if (swimmer.on && (travel.target || miniMove.to || flying || pilot.busy)) swimmer.stop();
        if ((pilot.busy || pilot.gear) && (travel.target || busy())) pilot.stop(); // nor the lift or the gear, worn on the roof too
        if (skyJump.go) { skyJump.go = false; if (!busy() && !travel.target) { flying = hud.flying = false; if (hands.held) hands.release(hands.held); if (skyJump.up) { b.place(b.curr.x, b.curr.y + skyJump.up, b.curr.z); skyJump.up = 0; } pilot.jump(b, skyJump.yaw, skyJump.vx, skyJump.vz); aim = me.yaw = skyJump.yaw; turnLeft = 0; steering = false; } }
        if (sitting.seat && (travel.target || busy() || flying)) getUp(b); // nor a seat
        if (linbana.ride && (travel.target || busy())) linbana.ride = null; // nor the chairlift (paradis/)
        // on a train between the towns (trains/riding.ts): the train carries us
        const onRail = trainStep(b, !busy() && afoot(), !!travel.target, dt, intent);
        if (onRail) { if (!trainRide.spot) me.yaw = trainRide.yaw; hands.tick(b.curr, b.vel, me.yaw, pitch, dt, clock.t / 1000, ours, true); intent.jump = false; return; }
        if (travel.target) { // wait for the destination tiles, then drop in on the pavement
            const t = travel.target;
            skiGlide = 0;   // a jump lands standing, whatever glide there was
            // a jump carries nothing along: what is held drops where it is
            if (hands.held) hands.release(hands.held);
            if (t.land) { // from the town map: a clear spot, or beside the player (map/landing.ts)
                const o = obstaclesAt(t.x, t.z);
                if (!o) return;
                const s = t.land === 'beside' ? besideSpot(o, t.x, t.z, t.fromX, t.fromZ) : landingSpot(o, t.x, t.z);
                if (s) { t.x = s.x; t.z = s.z; if ('yaw' in s) t.yaw = s.yaw as number; }
                t.land = undefined;
            }
            const ground = standAt(t.x, t.z);
            if (ground == null) return;
            // into a room: on its floor, beside its furniture, once the house is solid (landJump.ts)
            const to = landJump(t, ground, loadedHalls(), (x, y, z) => b.clearAt(x, y, z), standAt, dt);
            if (!to) return;
            t.x = to.x; t.z = to.z; t.yaw = to.yaw;
            const y = to.y;
            b.place(t.x, y + 0.3, t.z);
            me.yaw = t.yaw; camYaw = t.yaw; turnLeft = 0; pitch = t.pitch ?? -0.1; flying = false; hud.flying = false;
            travel.target = null; travel.arrived = true; travel.landed = { x: t.x, z: t.z, still: !travel.settling }; travel.settling = false;
            me.position.set(t.x, y, t.z);
            return;
        }
        if (miniMove.to) { // bangolf's stairs (minigolf/): the fade is dark, so just go
            const t = miniMove.to;
            skiGlide = 0;
            if (hands.held) hands.release(hands.held);
            b.place(t.x, t.y + 0.3, t.z);
            me.yaw = camYaw = aim = t.yaw; turnLeft = 0; pitch = -0.1;
            me.position.set(t.x, t.y, t.z);
            miniMove.to = null;
            return;
        }
        // in a bus or at its door (buses/riding.ts): sitting, the seat carries us
        turnBus.set = NaN; turnBus.add = 0;
        // along in somebody's taxi (taxi/along.ts): its seat moves us
        const along = alongStep(b, !busy() && !travel.target, dt, turnBus);
        if (along) intent.jump = false;
        const seated = along || afoot() && (!busRide.key && boatNear(b) ? boatStep(b, !travel.target, dt, intent.ahead, turnBus) : !busRide.key && balloonNear(b) ? balloonStep(b, !travel.target, dt, intent.ahead, turnBus) : !busRide.key && planeNear(b) ? planeStep(b, !travel.target, dt, intent.ahead, turnBus) : busStep(b, !busy() && !travel.target, dt, intent.ahead, turnBus));
        // on a seat in a room (seats/): the seat holds us; a jump gets us up, and the other prompts
        // near (a machine, bangolf's door, the tower, a bicycle) come before a seat's
        // (a game at a pub's table: taking the cue or the puck gets one up, and its prompt comes before a seat's;
        // so do a bus's or a train's door beside a bench)
        seatWorld.can = afoot() && !busy() && !travel.target && !intent.jump && !pool.session && !shuf.session && !bk.session && !bowl.session && !boule.on;
        seatWorld.offer = seatBeside(xTurn.what);
        seatWorld.walk = intent.ahead;
        seatWorld.jump = intent.jump;
        const wasOnSeat = !!sitting.seat;
        const onSeat = !seated && !aboardOf() && seatStep(b, seatWorld, dt, turnBus);
        if (wasOnSeat) intent.jump = false;     // a jump from a seat only gets one up
        if (!Number.isNaN(turnBus.set)) { me.yaw = camYaw = aim = turnBus.set; turnLeft = 0; }
        me.yaw += turnBus.add; camYaw += turnBus.add;
        fwd.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw));
        // on a lit track (elljus/) walking is jogging, and on skis a push glides on
        // on a rink's ice (skating/) skates glide longer still
        const track = flying || ride || sk.on || pilot.busy || tramp.on || swimmer.on || seated || onSeat ? '' : skating.on ? 'skate' : elljus.mode;
        const speed = flying ? FLY * (intent.run ? 3 : 1) : track === 'skate' ? (intent.run ? SKATE_FAST : SKATE) : speedFor(track, intent.run, WALK, RUN);
        // frozen (the map, a lobby, a game's screen …) stops the glide too: nobody drifts off behind it
        const push = Math.max(-1, Math.min(1, intent.ahead));
        skiGlide = track === 'ski' ? glide(skiGlide, push, dt, intent.frozen) : track === 'skate' ? skateGlide(skiGlide, push, dt, intent.frozen) : 0;
        const a = track === 'ski' || track === 'skate' ? skiGlide : push;
        // the chairlift on Paradisbacken (paradis/): X at the foot or the top sits one on a chair, with the bicycle,
        // the board or (in the snow) a pulka hung on; the rope carries one to the other end and lets one off there
        if (linbana.pressed) {
            linbana.pressed = false;
            const ts = towersOf(0);
            if (ts && linbana.prompt && !linbana.ride) {
                if (hands.held) hands.release(hands.held);
                const board = sk.on;
                if (board) sk.stepOff(b);
                if (sitting.seat) getUp(b);
                linbana.ride = { line: LIFTS[0]!, s: 0, down: linbana.prompt === 'down', hung: ride ? 'bike' : board ? 'board' : sledding.snow ? 'pulka' : 'foot' };
                linbana.prompt = '';
            }
        }
        if (gym.on && (travel.target || busy() || flying || seated || onSeat)) stopGym();
        if (gym.on) {
            // training at the outdoor gym: kept in one's place there (gym/)
            gymHold(b, FOOT, heightAt, dt);
            me.yaw = camYaw = aim = gymYaw(); turnLeft = 0;
        } else if (seated || onSeat) {
            // (busStep or seatStep moved the body to the seat)
        } else if (linbana.ride) {
            const r = linbana.ride, ts = towersOf(0)!;
            const there = rideStep(r, dt), seat = rideSeat(r, ts);
            if (there) {
                const off = r.down ? getOffBelow(r.line) : getOffAt(r.line), g = heightAt(off.x, off.z) ?? seat.y;
                b.place(off.x, g + 0.05, off.z);
                me.yaw = camYaw = aim = off.yaw; turnLeft = 0;
                if (ride) { ride.yaw = off.yaw; ride.v = 0; }   // (standing: rolling, the hill would take it straight back down)
                if (r.hung === 'board' && sk.carrying) sk.ride(b, off.yaw);
                linbana.ride = null;
                upFor = 1;
            } else {
                // sitting on the seat; a bicycle hangs under the chair with its rider on it
                const feet = seat.y - (r.hung === 'bike' ? 0.95 : 0.45);
                b.reset();
                b.moveTo(seat.x, feet + FOOT, seat.z, dt);
                me.yaw = aim = seat.yaw; turnLeft = 0;
                if (ride) { ride.yaw = seat.yaw; ride.v = 0; }
            }
        } else if (skier.ski) {
            // on water skis: behind a boat the game drives (waterski/skier.ts)
            skiIn.jump = intent.jump; skiIn.fast = intent.run;
            inWay.length = 0;
            for (const r of remotes.values()) { const e = r.samples[r.samples.length - 1]?.e; if (e && (isSwim(e.anim) || isWaterski(e.anim))) inWay.push(e); }
            if (!skier.tick(b, skiIn, inWay, playsBy(), dt)) skier.end(b);
            if (skier.ski) { me.yaw = aim = skier.ski.yaw; turnLeft = 0; }
        } else if (tramp.on) {
            // on a trampoline: it throws us up again and again (trampoline/jumper.ts)
            if (trampPress.pressed) tramp.off(b, heightAt);
            bounceIn.press = intent.jump; bounceIn.held = intent.up;
            tramp.tick(b, bounceIn, dt);
        } else if (swimmer.on) {
            // in the water: swim the way we look, Space dives (swim/swimmer.ts)
            const v = intent.frozen ? 0 : push * (intent.run ? SWIM_FAST : SWIM), p = b.curr;
            swimIn.vx = fwd.x * v; swimIn.vz = fwd.z * v; swimIn.dive = intent.jump; swimIn.seconds = serverNow() / 1000; swimIn.playerId = play.myId;
            swimIn.held = intent.up; swimIn.pitch = pitch;
            swimmer.suit = swimUi.suit;
            if (atEdge(heightAt, p.x, p.z, swimIn.vx, swimIn.vz, closedDry, closedBy)) { sayBorder(p.x, p.z, swimIn.vx, swimIn.vz); swimIn.vx = swimIn.vz = 0; }
            b.movers = movers.pool;
            b.nMovers = movers.gather(p.x, p.z);
            swimmer.tick(b, swimIn, lake, dt);
            swum += dt;
        } else if (!flying && pilot.busy) {
            stick.ahead = a; stick.aim = aim; stick.pull = intent.jump;
            pilot.tick(b, stick, dt);
            if (pilot.flight) me.yaw = pilot.flight.yaw;
        } else if (flying) {
            const p = b.collider.translation();
            const dy = ((intent.up ? 1 : 0) - (intent.down ? 1 : 0)) * speed * dt;
            let x = p.x + fwd.x * a * speed * dt, z = p.z + fwd.z * a * speed * dt;
            // nor past the border, from the air either
            if (pastBorder(x, z) && pastBy(x, z) > pastBy(p.x, p.z)) { const beach = onStrand(p.x, p.z); x = p.x; z = p.z; if (!beach) sayNoGround('border'); }
            // never below the ground: the capsule bottom stays on or above the terrain
            const h = heightAt(x, z);
            b.reset();
            b.moveTo(x, h == null ? p.y + dy : Math.max(p.y + dy, h + FOOT), z, dt);
        } else if (sk.on) {
            const i = sk.input;
            i.ahead = intent.ahead; i.aim = aim; i.fast = intent.run; i.jump = (intent.up || intent.jump) && !intent.frozen;
            if (intent.frozen) i.ahead = 0;
            b.movers = movers.pool;
            b.nMovers = movers.gather(b.curr.x, b.curr.z);
            b.turned = 0;
            prevYaw = sk.yaw;
            const banked = sk.mode === 'bank';
            sk.tick(b, dt);
            aim += b.turned; prevYaw += b.turned;
            // turned round by itself (up a quarterpipe and back down): the aim turns with it, or
            // the rider would carve back towards where they came from
            const jump = wrapAngle(sk.yaw - prevYaw);
            if (banked || sk.mode === 'bank') aim = sk.yaw;
            else if (Math.abs(jump) > 1) aim = wrapAngle(aim + jump);
            me.yaw = sk.yaw;
            // a board doesn't go past the border: off it there
            if (pastBorder(b.curr.x, b.curr.z)) { sk.putDown(b, me.yaw, true); sayNoGround('border'); }
            if (b.impact > 3 && !reducedMotion.matches) dip = Math.min(0.12, b.impact * 0.015);
            b.impact = 0;
            const p = b.collider.translation();
            b.rescue(floorBelow(loadedHalls(), p.x, p.y, p.z, heightAt(p.x, p.z)));
        } else if (sledding.sled) {
            // on a pulka: it slides down the slope, turns to where we look, S brakes (sledding/sled.ts)
            const p = sledding.sled;
            sledStep(p, slopeAt(heightAt, b.curr.x, b.curr.z), { aim, brake: intent.ahead < -0.3, loose: !onHill(b.curr.x, b.curr.z) }, dt);
            want.x = p.vx; want.z = p.vz; want.jump = false;
            b.movers = movers.pool;
            b.nMovers = movers.gather(b.curr.x, b.curr.z);
            b.step(dt, want);
            // a tree, a wall or somebody in the way takes the speed
            if (Math.hypot(b.motor.vx, b.motor.vz) < Math.hypot(p.vx, p.vz) - 0.5) { p.vx = b.motor.vx; p.vz = b.motor.vz; }
            me.yaw = p.yaw;
            if (b.impact > 3) dip = Math.min(0.45, dip + b.impact * 0.035);
            b.impact = 0;
            const q = b.collider.translation();
            b.rescue(floorBelow(loadedHalls(), q.x, q.y, q.z, heightAt(q.x, q.z)));
            // Space, a stop at the bottom, the snow gone, off the hill, a screen open: up again
            if (intent.jump || stopped(p) || !sledding.snow || intent.frozen || !onHill(q.x, q.z, true)) { standUp(); intent.jump = false; }
        } else if (car) {
            // in a taxi: it goes by its own rules (taxi/car.ts), our body in its middle
            prevYaw = car.ride.yaw;
            wheel.ahead = intent.frozen ? 0 : intent.ahead; wheel.aim = aim; wheel.brake = intent.up || intent.frozen;
            if (lettingOut()) { wheel.ahead = 0; wheel.brake = true; }   // a friend is to get out: it stops by itself
            car.tick(b, wheel, lookRound(car.x, car.z, car.ride.yaw, undefined, car.ride.v), dt);
            me.yaw = car.ride.yaw;
            if (car.pulling) aim = car.ride.yaw;
            drove += Math.abs(car.ride.v) * dt;
        } else if (ride) {
            const r: Ride = ride;
            b.movers = movers.pool;
            b.nMovers = movers.gather(b.curr.x, b.curr.z);
            prevYaw = r.yaw;
            // a bicycle stops at the edge of the ground there is too
            const edge = (() => {
                const p = b.collider.translation(), vx = -Math.sin(r.yaw), vz = -Math.cos(r.yaw);
                const at = intent.ahead > 0 && atEdge(heightAt, p.x, p.z, vx, vz, closed, closedBy);
                if (at) sayBorder(p.x, p.z, vx, vz);
                return at;
            })();
            cycleTick(r, b, { ahead: edge ? 0 : intent.ahead, aim, fast: intent.run, brake: intent.up || edge }, ridden?.fit.pitch ?? 0, dt);
            aim += b.turned; prevYaw += b.turned;
            me.yaw = r.yaw;
            if (b.impact > 3) dip = Math.min(0.45, dip + b.impact * 0.035);
            b.impact = 0;
            const p = b.collider.translation();
            b.rescue(floorBelow(loadedHalls(), p.x, p.y, p.z, heightAt(p.x, p.z)));
        } else {
            const lakeY = b.motor.grounded ? waterAt(b.curr.x, b.curr.z) : null, wade = lakeY == null ? 1 : wadePace(lakeY - b.curr.y);   // slower the deeper one wades
            want.x = fwd.x * a * speed * wade; want.z = fwd.z * a * speed * wade; want.jump = intent.jump;
            // never off the ground there is (a cell on its way, the region's end), nor into deep water: along its edge, else
            // wait there (world/light/edge.ts)
            {
                const p = b.collider.translation(), shut = busy() && !onBoat() && !inBasket() && !inPlane() ? closed : closedDry;
                if (atEdge(heightAt, p.x, p.z, want.x, want.z, shut, closedBy)) {
                    sayBorder(p.x, p.z, want.x, want.z);
                    [want.x, want.z] = slideAlong(heightAt, p.x, p.z, want.x, want.z, shut, closedBy);
                }
            }
            b.movers = movers.pool;
            b.nMovers = movers.gather(b.curr.x, b.curr.z);
            b.step(dt, want);
            me.yaw += b.turned;
            pilot.walked(b, me.yaw);
            if (pilot.flight) { aim = me.yaw = pilot.flight.yaw; turnLeft = 0; steering = false; }
            if (b.impact > 3) dip = Math.min(0.45, dip + b.impact * 0.035);
            b.impact = 0;
            const p = b.collider.translation();
            b.rescue(floorBelow(loadedHalls(), p.x, p.y, p.z, heightAt(p.x, p.z)));
            // out where one can't stand any more, or down into it: one swims (swim/); nothing comes along in the hands
            if (!pilot.busy && swimmer.walked(b, lake)) { entry.speed = swimmer.splash; if (hands.held) hands.release(hands.held); if (sk.carrying) sk.putDown(b, me.yaw, true); }
            // up on a trampoline: by its prompt, or by jumping up onto its mat (trampoline/)
            if (!busy() && !travel.target && !intent.frozen) { if (trampPress.pressed) tramp.step(b); else tramp.walked(b); }
            if (tramp.on && hands.held) hands.release(hands.held);
            if (tramp.on && sk.carrying) sk.putDown(b, me.yaw, true);
            // walking down a sledding hill in the snow: sit down on a pulka (sledding/)
            upFor = Math.max(0, upFor - dt);
            const vx = b.motor.vx, vz = b.motor.vz;
            const down = sledding.snow && upFor === 0 && !pilot.busy && !tramp.on && !hands.held && !sk.has && !busy() && !intent.frozen
                && !!onHill(p.x, p.z) && goingDown(vx, vz, slopeAt(heightAt, p.x, p.z));
            downFor = down ? downFor + dt : 0;
            if (downFor >= ON_AFTER) { sledding.sled = sitDown(vx, vz, me.yaw); aim = me.yaw; turnLeft = 0; downFor = 0; }
        }
        // hands: carry what is held in front of the chest, pick up or throw on R (props/hands.ts)
        hands.tick(b.curr, b.vel, me.yaw, pitch, dt, clock.t / 1000, ours, !afoot() || counting());
        intent.jump = false;
        // out with the water skis, from the jetty (waterski/)
        if (skiPress.pressed && !skier.ski && afoot() && skier.near(b.curr) && !busy() && !travel.target && !hands.held && !sk.has && skier.begin(b, serverNow())) { me.yaw = camYaw = aim = skier.ski!.yaw; turnLeft = 0; pitch = -0.12; }
        skiPress.pressed = false;
        trampPress.pressed = false;
    };
    const offTick = onTick('post', tick);
    // read by the dev checks and, with ?probe=1, the browser check (src/probe.ts)
    if (PROBE) debug.turn = (yaw) => { me.yaw = camYaw = aim = yaw; };
    if (PROBE) debug.player = () => body && ({ p: body.collider.translation(), motor: body.motor, riding: !!body.riding, curr: body.curr });
    if (import.meta.env.DEV) debug.place = (x, y, z) => body?.place(x, y, z);

    useTimedFrame('du', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.05);
        // with no body yet (no ground to stand on) a pinned camera still looks where it was asked to
        if (!body) { pinCamera(three.camera as PerspectiveCamera); return; }
        const b = body;
        hud.locked = lock.isLocked.value;
        rideViewTick();
        // Aiming uses a free cursor to pull the disc, even after walking here with mouse look.
        const aimingDisc = golfAiming();
        if (aimingDisc && !wasAiming) {
            const yaw = teeFacing();
            if (yaw != null) { me.yaw = camYaw = aim = yaw; turnLeft = 0; pitch = -0.1; }
        }
        if ((aimingDisc || mini.playing) && lock.isLocked.value) lock.unlock();
        else if (lock.isLocked.value) {
            look(-lock.movement.x * 0.0022, -lock.movement.y * 0.0022);
        }
        if (touch.lookX || touch.lookY) { // a full screen-width drag turns about 180°
            const k = 3.2 / Math.max(innerWidth, 1);
            look(-touch.lookX * k, -touch.lookY * k);
            touch.lookX = 0; touch.lookY = 0;
        }
        // the controller's right stick, but not behind a map or a game's own picture
        if (!still || selfie.on) { const x = steerStick(input.axes[2]!), y = steerStick(input.axes[3]!); if (x || y) look(-x * PAD_TURN * dt, -y * PAD_LIFT * dt); }
        // Y: a trick's grab on a board; the view from outside, seated in a bus or a train; the other prompt there is, else the view
        const second = input.button('Y') && !sk.on && !still && !rideView.can && (car ? cardUp() && !!(taxiPress.pass = true) : pressSecond());
        // (sitting in a bus or a train: the view from outside it, rideview/)
        if (!mini.playing && (input.justPressed('view') || (!sk.on && !still && !second && input.justPressed('hold')) || touch.viewPressed) && !rideViewPress()) hud.view = hud.view === 'first' ? 'third' : 'first';
        // flying is off while a game is played
        const inRound = busy();
        // on a board F is a flip (skateboard/), not flying
        if (sk.on && (input.justPressed('fly') || input.justPressed('flick') || boardPress.trick)) sk.input.flip = true;
        else if ((input.justPressed('fly') || touch.flyPressed) && mayFly() && !inRound && !vehicleUi.riding && !onTrain() && !linbana.ride) { if (ride) getOff(b); if (sk.on) sk.stepOff(b); if (pilot.busy) pilot.stop(); flying = !flying; hud.flying = flying; }
        boardPress.trick = false;
        sk.input.grab = sk.on && (input.isDown('wave') || input.isDown('hold') || boardPress.hold);
        if (sk.on && (input.justPressed('wave') || input.justPressed('hold') || boardPress.pressedHold)) sk.input.pressed = true;
        boardPress.pressedHold = false;
        // flying is off while a game is played, and for anybody who isn't an admin (signed out, say)
        if ((inRound || !mayFly()) && flying) { flying = false; hud.flying = false; }
        touch.viewPressed = false; touch.flyPressed = false;
        if (input.justPressed('bus2')) seatPress.pressed = true;   // Z: sit down, get up (seats/)
        // X (the gamepad's RB) is whoever's turn it is of all that offer something here, and so says the prompt (hud/xTurn.ts);
        // with no prompt up it still gets one off a bicycle or a board under way. A tapped prompt is its own
        setTurn(whose(ways));
        // on a controller its X does it too, where there is nothing to pick up, put down, throw or do a trick with
        const xPress = input.justPressed('bike') || (input.button('X') && !still && !sk.on && !sk.carrying && !hud.carry && !cardUp() && !taxiUi.road);
        const x = xTap.what || (xPress ? xTurn.what : '');
        if (x) ways[x].press(b);
        else if (xPress && !linbana.ride && !boardKey(b)) bikeKey(b);
        if (x || xPress) lookIn = 0;
        xTap.what = '';
        if (boardPress.replay) {
            boardPress.replay = false;
            if (sk.has && !busy() && !travel.target && performance.now() < boardUi.resultUntil) {
                if (sk.carrying && afoot()) onBoard(b);
                if (sk.on) sk.startRun();
            }
        }
        if (boardPress.pick) { pickBoard(b, boardPress.pick); boardPress.timed = false; boardPress.pick = ''; lookIn = 0; }
        if (boardPress.alt) { boardPress.alt = false; if (sk.carrying && !linbana.ride) sk.putDown(b, me.yaw, true); lookIn = 0; }
        lookIn -= dt;
        if (lookIn <= 0) { // five times a second: a bicycle here, a place for one?
            lookIn = 0.2;
            const g = pilot.promptAt(b, !ride && !sk.on && !flying && !sledding.sled && !inRound && !travel.target);
            if (glideUi.prompt !== g) glideUi.prompt = g;
            pilot.show(b);
            const p = linbana.ride ? '' : bikePrompt(b);
            if (bikeUi.prompt !== p) bikeUi.prompt = p;
            const cp = linbana.ride || p ? '' : taxiPrompt(b);
            if (taxiUi.prompt !== cp) taxiUi.prompt = cp;
            if (car || taxiUi.friends.length) showFriends();
            if (car) {
                const v = Math.abs(car.ride.v), off = !!round.on && v < 0.5 && (car.stuck > 1.2 || (round.on.d > 5 && round.on.d < 40) || Math.abs(wrapAngle(round.on.yaw - car.ride.yaw)) > 2);
                Object.assign(taxiUi, { kmh: Math.round(v * 3.6), limit: Math.round((Math.max(round.sign, car.limitIn(round)) * 3.6) / 5) * 5, held: lettingOut() ? 'out' : v < 0.3 && intent.ahead > 0 ? car.held : '', road: off, fresh: drove < 60 });
            }
            const ts = towersOf(0), c = b.curr;
            const may = !!ts && !car && !linbana.ride && !flying && !pilot.busy && !sledding.sled && !inRound && !travel.target && !onTrain() && !aboardOf();
            const lp = !may ? '' : atBoarding(LIFTS[0]!, ts, c.x, c.y, c.z) ? 'up' : atTopBoarding(LIFTS[0]!, ts, c.x, c.y, c.z) ? 'down' : '';
            linbana.prompt = lp;
            if (linbanaUi.prompt !== lp) linbanaUi.prompt = lp;
            const lr = !linbana.ride ? '' : linbana.ride.down ? 'down' : 'up';
            if (linbanaUi.riding !== lr) linbanaUi.riding = lr;
            // the portal to Paradisfjället (paradis/portal.ts): on foot, X before it or a step into its ring
            const fp = !ride && !sk.on && !flying && !pilot.busy && !sledding.sled && !inRound && !travel.target && !onTrain() && !aboardOf() && !linbana.ride && !fjall.open && !flyg.open && !factory.open;
            const fly = fp && atFlyg(c.x, c.z), fat = fp && atPortal(c.x, c.z);
            if (flyg.prompt !== fly) flyg.prompt = fly;
            const ind = fp && atBmx(c.x, c.z); if (factory.prompt !== ind) factory.prompt = ind;
            if (fp && inBmx(c.x, c.z)) bmxPress.pressed = true;
            if (fp && inFlyg(c.x, c.z)) flygPress.pressed = true;
            if (fjall.prompt !== fat) fjall.prompt = fat;
            if (fp && inPortal(c.x, c.z)) fjallPress.pressed = true;
            // the secret portal in the wood, and the one home from the beach (strand/)
            if (!travel.target) strandLook(c.x, c.z, !flying && !pilot.busy, fp && !busy() && !strand.going);
            const bp = linbana.ride ? '' : boardPromptAt(b), alt = sk.carrying && !linbana.ride;
            if (boardUi.prompt !== bp) boardUi.prompt = bp;
            if (boardUi.alt !== alt) boardUi.alt = alt;
            // before the graffiti wall (graffiti/)
            const wall = fp && !hands.held && !sitting.seat && atWall(c.x, c.z);
            if (graffiti.prompt !== wall) graffiti.prompt = wall;
            // at the end of a bathing place's jetty: fishing (fiske/); X casts, and one stands there facing out
            const spot = fp && !hands.held && !sitting.seat && afoot() && !swimmer.on && !inRound ? spotAt(c.x, c.z) : null;
            if (fiske.spot !== (spot?.id ?? '')) fiske.spot = spot?.id ?? '';
            if (fiskePress.start) { fiskePress.start = false; if (spot && !fiske.round) { startFishing(spot); me.yaw = spot.yaw; } }
            if (fiske.round && (!spot || inRound)) stopFishing();
            // at the outdoor gym (gym/): X begins a pass, or "Spela" in Alla spel did
            const atGym = fp && !hands.held && !sitting.seat && afoot() && !swimmer.on && !inRound && nearGym(c.x, c.z);
            if (gym.near !== atGym) gym.near = atGym;
            if (atGym && !gym.on && (gymPress.start || takeWish())) startGym();
            gymPress.start = false;
            // the concert in the park: what is played, and dancing along before the stage (konsert/)
            konsertTick(fp && !hands.held && !sitting.seat && afoot());
            // a trampoline beside us; on one, the way down (trampoline/)
            const tp = tramp.on ? 'off' : !inRound && !travel.target && !hands.held && afoot() && !linbana.ride && !onTrain() && !aboardOf() && !sitting.seat && tramp.near(b.curr) ? 'on' : '';
            if (trampUi.prompt !== tp) trampUi.prompt = tp;
            swimUi.offer = fp && !sitting.seat && !swimmer.on && !skier.ski && lakeTemp() < COLD && atBath(c.x, c.z, 5);
            if (swimUi.suit && !swimmer.on && (skier.ski || !atBath(c.x, c.z, 20))) swimUi.suit = false;
            const wp = skier.ski ? 'off' : skier.near(b.curr) && !inRound && !travel.target && !hands.held && !sk.has && afoot() ? 'on' : '';
            if (skiUi.prompt !== wp) skiUi.prompt = wp;
            // a moose that is used to people near (wildlife/tame.ts)
            const mp = !offer.on && offer.nearD < ASK && !inRound && !travel.target && !hands.held && afoot() && !linbana.ride && !onTrain() && !aboardOf() && !sitting.seat;
            if (tameUi.prompt !== mp) tameUi.prompt = mp;
            if (bp === 'take') { const l = sk.looseNear(b.curr.x, b.curr.y, b.curr.z), k = l ? boardKindOf(l.id) : boardUi.kind; if (boardUi.kind !== k) boardUi.kind = k; }
            if (bp !== 'pick' && isOpen('board')) closePanel('board');
            if (isOpen('board') || bp === 'pick') {
                const c = sk.choices(b.curr.x, b.curr.z); if (c.join() !== boardUi.choices.join()) boardUi.choices = c;
                const k = sk.kindsNear(b.curr.x, b.curr.z); if (k.join() !== boardUi.kinds.join()) boardUi.kinds = k;
            }
        }
        // R or the touch button: pick up the nearest carriable prop, or throw what is held
        // (not the same press as the prompt's: a board just taken would be put down again)
        if (!sk.on && !(xPress && input.button('X')) && (input.justPressed('grab') || touch.grabPressed) && !linbana.ride && !selfie.on) { if (car) { if (taxiUi.road && !taxiUi.asks.length) taxiPress.road = true; else if (cardUp()) taxiPress.take = true; } else if (sk.carrying) { sk.putDown(b, me.yaw, true); lookIn = 0; } else if (mini.prompt === 'down' && myTurn('minigolf') && !hands.held && !touch.grabPressed) miniSummer.pressed = true; else hands.press(); }
        touch.grabPressed = false;
        answerAsks();   // (whoever asks to come along in our taxi)
        if (taxiPress.road) { taxiPress.road = false; if (car) toRoad(b); lookIn = 0; }
        const carry = hands.held ? 'held' : hands.near >= 0 ? 'near' : '';
        if (hud.carry !== carry) hud.carry = carry;

        // gamepad Back opens and closes the town map (M and the button: map/Map.tsx)
        // (in photo mode nothing is seen but the town: nothing opens by the gamepad there, and B leaves it)
        const bare = hudView.photo;
        if (input.justPressed('map') && !bare) mapToggle.fn?.();
        // O or the gamepad's B: the events view, in front of the billboard on Stortorget (events/)
        if (bare && !selfie.on && input.button(TOWN.events)) togglePhoto(false);
        else if (input.justPressed('events') && !selfie.on) { eventsKey(); historyKey(); }
        // the counting seeker stands still with eyes closed; nobody walks while the map or the events are open
        const frozen = counting() || mapState.open || eventsUi.open || historyUi.open || hub.open || lobbyScreen.open || !!pilot.ride || golf.charging || mini.playing || arcadeUi.open || fjall.open || flyg.open || factory.open || court.on || pingis.on || bad.on || live3.on || pool.session || shuf.session || bk.session || bowl.session || bowl.picking || boule.on || selfie.on || !!fiske.round || gym.on;
        // Start: the menu (what goes about in it: input/focus.ts); in a game the button is the game's
        if (input.justPressed('menu') && !gameNow() && !frozen && !bare) openPanel('menu');
        // the d-pad: the emotes, the mic
        if (input.justPressed('emotes') && !gameNow() && !frozen && !bare) toggleWheel(true);
        if (input.justPressed('mic') && !gameNow() && !frozen && !bare) void toggleMic();
        still = frozen;
        // fishing (fiske/): Space or A pulls (Dra!), B reels in and walks off
        if (fiske.round) {
            if (input.justPressed('jump')) fiskePress.pull = true;
            if (input.justPressed('events')) stopFishing();
            fishTick();
        }
        if (gym.on) gymTick();   // at the outdoor gym (gym/)
        // a selfie (the emote wheel, the menu, the d-pad's down): Space or A takes it, X saves it, B goes on
        if (selfie.on) {
            if (input.justPressed('jump')) shoot();
            else if (input.justPressed('grab')) savePicture();
            else if (input.justPressed('events')) closeSelfie();
        } else if (input.justPressed('selfie') && !frozen && !aimingDisc && !inRound) openSelfie();
        // Q or the d-pad's up: the flashlight (flashlight/); in a game's own screen the key is the game's
        if (input.justPressed('torch') && !frozen && !aimingDisc) toggleFlashlight();
        me.pitch = pitch;
        const keysF = input.axis('forward');
        const forward = frozen ? 0 : keysF !== 0 ? keysF : touch.moveY || -input.axes[1]!;
        // Catch the approach even when running. Release and press again to step away.
        stopAtLie = aimingDisc && (!wasAiming || stopAtLie) && Math.abs(forward) > 0.05;
        wasAiming = aimingDisc;
        // on a trampoline the stick and WASD ask for tricks, they don't walk (trampoline/)
        const side = frozen && !selfie.on ? 0 : input.axis('strafe') || input.axes[0]! || touch.moveX, onTramp = !!tramp.on;
        bounceIn.trick = onTramp ? stickTrick(forward, side) : null;
        // on water skis the sides swing one out; in the air they, and up and down, are tricks
        const onSki = !!skier.ski;
        skiIn.steer = side;
        skiIn.trick = onSki ? stickTrick(forward, side) : null;
        const f = stopAtLie || onTramp || onSki ? 0 : forward;
        const s = onTramp || onSki ? 0 : swimmer.on ? 0.74 * side : side;
        const within = !!trainRide.spot || !!seatedIn();   // in a train's inside, and from a seat in a bus, one looks through one's own eyes
        // Use the player's eyes for the throw without changing their saved walking view.
        // (nor through them on a trampoline: the camera takes it calmly, outside)
        const third = (hud.view === 'third' || onTramp || onSki || selfie.on || gym.on) && !within && !aimingDisc;
        // sideways turns the player (and so the camera behind it)
        // flying, like cycling: A/D turn while held and it flies straight on after (the mouse aims)
        if (pilot.flight) { if (s) { aim = pilot.flight.yaw - s * GLIDE_STEER; steering = true; } else if (steering) { aim = pilot.flight.yaw; steering = false; } }
        else if (sledding.sled) aim = sledAim(aim - s * TURN * dt);
        else if (!ride && !sk.on) { if (!rideTurn(-s * TURN * dt, 0)) me.yaw -= s * TURN * dt; }
        else if (sk.on && (sk.balancing || sk.mode === 'bank')) { aim = sk.yaw; steering = false; }
        else if (s) { aim = (ride ? ride.yaw : sk.yaw) - s * STEER; steering = true; }
        else if (steering) { aim = ride ? ride.yaw : sk.yaw; steering = false; }
        sk.input.steer = s; sk.input.ahead = f;
        if (sk.on) sk.previewFlick();
        // backwards: in third person turn round once per press and walk the other way
        let ahead = f;
        if (third && f < -0.3 && !ride && !sk.on && !pilot.flight && !sledding.sled && !sitting.ride) {
            if (!backHeld) turnLeft += Math.PI;
            ahead = -f;
        }
        backHeld = third && !sitting.ride && f < -0.3 && !ride && !sk.on && !pilot.flight && !sledding.sled;
        if (turnLeft > 0) {
            const step = Math.min(turnLeft, TURN_AROUND * dt * (swimmer.on ? 0.58 : 1));
            me.yaw += step; turnLeft -= step;
            if (turnLeft > 1) ahead *= 0.2; // mostly turn on the spot first
        }
        // following another player (follow/): one's own walking ends it, else one walks after them
        const led = frozen ? null : followTick(b.curr, me.yaw, dt, f !== 0 || s !== 0, afoot() && !sitting.seat && !seatedIn() && !trainRide.spot);
        if (led) { me.yaw = led.yaw; ahead = led.ahead; }
        intent.ahead = ahead;
        intent.frozen = frozen;
        intent.run = input.isDown('run') || touch.run || !!led?.run;
        intent.up = input.isDown('jump') || touch.jump;
        intent.down = input.isDown('down') || touch.down;
        // a press is kept until a tick consumes it (the motor buffers it a little longer)
        // at my lie in disc golf Space throws (discgolf/DiscGolf.tsx), it doesn't jump
        if (!frozen && !golf.ready && !mini.ready && (input.justPressed('jump') || touch.jumpPressed)) intent.jump = true;
        touch.jumpPressed = false;
        // anything the player does after a jump ends what the halls may put right about where it landed
        if (travel.landed?.still && (f || s || intent.jump || intent.up || sitting.seat || !!seatedIn() || flying)) travel.landed.still = false;

        // draw between the last two ticks
        drawn.lerpVectors(b.prev, b.curr, alpha());
        const cab = onTaxiSeat(drawn);   // (along in somebody's taxi: where that is drawn now)
        const nx = drawn.x, ny = drawn.y, nz = drawn.z;
        // mid-teleport, me.position already points at the destination (the streamer loads it)
        if (!travel.target) { me.position.copy(drawn); me.velocity.copy(b.vel); }
        // the trampoline's lines (trampoline/TrampolineHud.tsx)
        if (trampUi.on !== onTramp) {
            trampUi.on = onTramp;
            // in a narrow garden it turns us so that the camera has room behind
            if (tramp.on) {
                const m = tramp.on.mat, from = { x: m.x, y: m.y + 1.5, z: m.z }, out = (y: number) => Math.min(...[-0.2, 0, 0.2].map((a) => cameraWay(from, { x: Math.sin(y + a) * 0.98, y: 0.2, z: Math.cos(y + a) * 0.98 }, TRAMP_DIST + 1, true)));
                me.yaw = roomBehind(me.yaw, out, TRAMP_DIST);
                turnLeft = 0;
            }
        }
        if (onTramp) { const [l, m] = tramp.lines(playsBy()); if (trampUi.line !== l) trampUi.line = l; if (trampUi.small !== m) trampUi.small = m; }
        saveIn -= dt;
        if (saveIn <= 0) { if (pilot.keepsPosition(b) && !onBoat() && !inBasket() && !inPlane() && !mini.inside && !linbana.ride && !tramp.on && !sitting.ride && !swimmer.on && !skier.ski) savePosition(); saveIn = 1; }
        // walking speed relative to the ground (riding a train is not running)
        const horiz = pilot.busy ? 0 : flying ? Math.hypot(b.vel.x, b.vel.z) : Math.hypot(b.motor.vx, b.motor.vz);
        me.anim = onTrain() ? RIDE_ANIM : pilot.anim() ?? (flying ? 'fly' : car ? (myTaxi.fare ? FARE_ANIM : DRIVE_ANIM) : ride ? 'idle' : sk.on ? sk.pose : !!seatedIn() || sitting.seat ? 'sit' : horiz > 5 ? 'run' : horiz > 0.3 ? 'walk' : 'idle');
        if (sitting.ride?.anim) me.anim = sitting.ride.anim;   // (climbing up to a slide)
        // on a pulka: sitting in it (others draw it by the anim); the snow on the hills five times a second
        sledTick(dt);
        if (sledding.sled) me.anim = 'sled';
        if (linbana.ride) me.anim = linbana.ride.hung === 'bike' ? 'idle' : linbana.ride.hung === 'pulka' ? 'sled' : 'sit';
        if (tramp.on) me.anim = tramp.anim;
        if (gym.on) me.anim = gymAnim();
        if (skier.ski) me.anim = skier.ski.anim; else skier.idle(dt);
        if (skiUi.line !== skier.line) skiUi.line = skier.line;
        if (skiUi.small !== skier.small) skiUi.small = skier.small;
        if (swimmer.anim && !flying && !pilot.busy && !sitting.seat && !linbana.ride) me.anim = swimmer.anim;
        swimLines(swimmer, playsBy(), swum < 6);
        // gestures while standing: G waves, the emote wheel (E) picks one; walking stops it.
        // Standing still a while, you blow into your hands.
        const picked = takePicked() ?? (input.justPressed('wave') && !sk.on ? 'wave' : null);
        if (picked) { gesture = picked; gestureLeft = emoteSeconds(picked); stillFor = 0; }
        if (me.anim !== 'idle' || ride) { gestureLeft = 0; blowLeft = 0; stillFor = 0; } else stillFor += dt;
        gestureLeft = Math.max(0, gestureLeft - dt);
        if (blowLeft > 0) blowLeft = Math.max(0, blowLeft - dt);
        else if (stillFor > COLD_AFTER && gestureLeft === 0 && !elljus.mode && !skating.on) { blowLeft = BLOW_TIME; stillFor = 0; }
        if (gestureLeft > 0) { me.anim = gesture; blowLeft = 0; } else if (blowLeft > 0) me.anim = 'blow';
        // on a lit track: jogging with a headband, or on skis (others see it by the anim)
        // holding out a twig to a moose, standing still; walking off a little is all right, it follows
        if (tamePress.pressed) { tamePress.pressed = false; if (startOffer()) tameUi.prompt = false; }
        if (offer.on) { if (!afoot() || busy() || travel.target || hands.held || sitting.seat) endOffer(); else if (me.anim === 'idle' || me.anim === 'blow') { me.anim = 'give'; if (!s && offer.x) me.yaw = turned(me.yaw, nx, nz, dt); } }
        const free = !flying && !ride && !sk.on && !pilot.busy && !tramp.on && !swimmer.on && !skier.ski && !seatedIn() && !busy();
        trackTick(nx, nz, free, dt);
        // on a rink's ice: skates, a helmet and a scarf (others see it by the anim)
        skateTick(nx, nz, free, dt);
        const moving = me.anim === 'idle' || me.anim === 'walk' || me.anim === 'run';
        if (skating.on && moving) me.anim = 'skate';
        else if (elljus.mode && moving) me.anim = elljus.mode;

        // a selfie, on one's own two feet: the phone held out, seen from it
        if (selfie.on) {
            if (!free || onTrain() || aboardOf() || linbana.ride || sledding.sled || sitting.seat || hands.held || sk.has || travel.target || !b.motor.grounded) closeSelfie('Stå på dina egna ben för att ta en selfie.');
            else me.anim = 'selfie';
        }

        if (creator.version !== lookVersion || dressNow() !== dress) { // the creator closed: new figure (net/profile.ts tells the others); the armour on or off
            lookVersion = creator.version;
            dress = dressNow();
            avatarSlot.remove(avatar.group); avatar.dispose(); avatar = mine(); avatarSlot.add(avatar.group);
            ridden?.seat(avatar);
            sk.model?.seat(avatar);
        }

        // glow while waiting for others to join my game
        const glowing = isWaitingHost(play.myId);
        if (glowing && !glow) { glow = makeGlow(); avatarSlot.add(glow.group); }
        if (glow) { glow.group.visible = glowing; glow.group.position.copy(drawn); if (glowing) glow.update(dt); }

        breath.mine = avatar.group;   // (one's own breath isn't to stand in the middle of the picture)
        avatar.group.position.copy(drawn);
        const yaw = ride || sk.on ? prevYaw + wrapAngle(me.yaw - prevYaw) * alpha() : me.yaw;
        avatar.group.rotation.y = yaw;
        if (!ride && !sk.on) pilot.pose(rig, avatar.group, yaw);   // (a bicycle turns the figure itself)
        if (sitting.ride) onToy(avatar.group, sitting.seat?.key, sitting.seat!.yaw, sitting.ride.anim ?? 'sit');
        avatar.group.visible = rideView.on ? !onTrain() || within : third && !onTrain();   // a rider sits inside the train (seen from outside it, in their seat)
        // direction of travel relative to facing (rotation.y sense): turns into strafes, backs up
        if (car) {
            avatar.group.visible = false;
            if (car.spec.air) { feel(dt, car.landed, car.ride.rate, car.ride.v); car.landed = 0; }
            Object.assign(myTaxi, { on: true, hidden: !third, x: nx, y: ny - 0.04, z: nz, yaw, pitch: car.pitch, v: car.ride.v, pressed: wheel.brake || (wheel.ahead < 0 && car.ride.v > 0), brake: wheel.brake || Math.abs(car.ride.v) < 0.1 || !!car.held || (wheel.ahead < 0 && car.ride.v > 0) });
        } else if (ride && ridden) {
            avatar.update(dt, 0, me.anim === 'idle' ? 'still' : me.anim, 0);
            ridden.update(dt, nx, ny, nz, yaw, ride.v);
            bikeFeel.frame(avatar.group.parent, dt, nx, ny, nz, yaw, ride.v, ridden.air);
        } else if (sk.on) {
            avatar.update(dt, 0, 'still', 0);
            sk.frame(dt, nx, ny, nz, yaw);
        } else if (avatar.group.visible) {
            if (skier.ski) avatar.update(dt, Math.hypot(b.vel.x, b.vel.z), me.anim, Math.atan2(-b.vel.x, -b.vel.z) - me.yaw);
            else avatar.update(dt, horiz, onTrain() ? 'sit' : me.anim, horiz > 0.05 && !sledding.sled ? Math.atan2(-b.motor.vx, -b.motor.vz) - me.yaw : 0, play.myId);
            if (sk.carrying) sk.frame(dt, nx, ny, nz, yaw);
        }
        // (not from a seat in a train or a bus, nor from a figure left beside a game's own picture)
        const lit = shine(!car && !onTrain() && !aboardOf() && !(frozen && inRound), nx, ny, nz, yaw, pitch);
        if (car) headlamps(nx, ny, nz, yaw, car.pitch);
        else if (cab) { avatar.group.visible = false; headlamps(cab.x, cab.y, cab.z, cab.yaw, cab.slope); }
        avatar.torch(lit);
        // the road signs send its light back, and that of the car one drives
        if (lit) reflexFrom(torch.x, torch.y, torch.z, 1.3, torchWay.x, torchWay.y, torchWay.z);
        else reflexFrom(nx, ny + 0.65, nz, car && light.night > DARK ? 1.6 : 0, -Math.sin(yaw), 0, -Math.cos(yaw));
        avatar.talk(voiceHud.speaking, mouths.mine, voiceHud.speaking && !selfie.on ? lookTo(nx, nz, yaw, seenPlayers()) : NaN);
        showTalking(avatar.group, voiceHud.speaking && !selfie.on);

        // a hard landing dips the camera, which springs back
        dip *= Math.exp(-7 * dt);
        const cam = three.camera as PerspectiveCamera;
        // the camera swings in behind the way the player faces (and walks)
        const chasing = sk.on && third && !selfie.on;
        const motion = chasing && !reducedMotion.matches;
        chase += ((chasing ? 1 : 0) - chase) * Math.min(1, dt * 6);
        if (!chasing && chase < 0.001) chase = 0;
        const cycles = !!ride && !car && third && !selfie.on && !reducedMotion.matches, bmx = motion && sk.kind === 'bmx';
        const leans = cycles ? bankOf(ride!.v, ride!.rate) : bmx && sk.mode === 'ground' ? bankOf(sk.speed, sk.roll.rate) : 0;
        bank = Math.abs(leans - bank) < 1e-4 ? leans : bank + (leans - bank) * Math.min(1, dt * 5);
        if (motion || cycles || boardLens) {
            const target = bmx || cycles ? lensOf(cycles ? ride!.v : sk.speed) - (bmx ? sk.pulse * 3 : 0) : motion ? Math.min(6, Math.max(0, sk.speed - 3) * 0.65) - sk.pulse * 3 : 0;
            boardLens = Math.abs(target - boardLens) < 0.02 ? target : boardLens + (target - boardLens) * Math.min(1, dt * 4);
        }
        const fov = townFov(cam.aspect, TOUCH, boardLens);
        const facing = chasing ? sk.chaseYaw(aim, motion) : ride || pilot.flight || sk.on || sledding.sled ? aim : skier.ski ? skier.ski.tow.yaw + skier.ski.a * 0.55 : me.yaw;
        camYaw = third || ride || sk.on || pilot.flight || sledding.sled ? camYaw + wrapAngle(facing - camYaw) * Math.min(1, dt * CAM_FOLLOW * (third ? 1 : 2)) : me.yaw;
        // Keep the coping below us in view during a high air. Ease back into
        // the usual chase distance before the wheels reach the flat.
        const high = motion ? Math.min(1, sk.aboveLip / 4.5) : 0;
        lipView = motion ? lipView + (high - lipView) * Math.min(1, dt * 7) : 0;
        // See the lifted wheels from the side without twisting the deck
        // away from its line of travel.
        truckView = motion ? truckView + ((sk.manual ? 1 : 0) - truckView) * Math.min(1, dt * 5) : 0;
        const fc = pilot.flightCam(), up = fc ? fc.up : 1.5 - chase * .43 - lipView * .94, over = fc ? fc.over : car ? (car.spec.air ? TRUCK_OVER : CAR_OVER) : ride ? BIKE_OVER : lipView * 3.8;
        camDist += ((fc ? fc.dist : car ? (car.spec.air ? TRUCK_DIST : CAR_DIST) : sk.on ? 3.6 + lipView * 1.65 : ride ? BIKE_DIST : onTramp ? TRAMP_DIST : onSki ? SKI_DIST : CAM_DIST) - camDist) * Math.min(1, dt * 3);
        // on a trampoline the camera goes up and down less than we do, and comes and goes softly
        if (tramp.on) matY = tramp.on.mat.y;
        calm += ((tramp.on ? TRAMP_CALM : 0) - calm) * Math.min(1, dt * 4);
        const lift = calm > 0.001 ? (matY - ny) * calm : 0;
        // Keep the horizon level. Ease out part of the small wave motion,
        // never the height of a jump or the step off the jetty.
        const afloat = onBoat();
        boatLift += ((afloat ? Math.max(-0.09, Math.min(0.09, STILL_DECK - ny)) * 0.6 : 0) - boatLift) * Math.min(1, dt * 12);
        let behind = false;   // the third-person camera behind the player (world/seeThrough.ts cuts what is between)
        immersion.depth = 0;
        const surface = swimmer.on ? lake.level(nx, nz, ny) : null;
        const submerged = surface != null && surface - ny > 1.55 && (swimmer.dive.down || swimmer.dive.air < AIR);
        // Cull land beyond the visibility of the water, including materials with no scene fog.
        if (submerged && !airFar) {
            airFar = cam.far;
            cam.far = poolAt(nx, ny, nz) || onStrand(nx, nz) ? 26 : 15;
            cam.updateProjectionMatrix();
        } else if (!submerged && airFar) {
            cam.far = airFar; airFar = 0;
            aside.t = aside.to = aside.now = 0;
            cam.updateProjectionMatrix();
        }
        if (submerged) {
            immersion.pool = !!poolAt(nx, ny, nz) || onStrand(nx, nz);   // (the sea off the beach is as clear)
            const eye = ny + 0.88;
            cam.position.set(nx, eye, nz);
            if (third) {
                camTarget.set(nx, eye, nz);
                // Over one shoulder so the kick does not hide the rest of the swimmer.
                const angle = camYaw + 0.43, tilt = Math.max(-1.35, pitch - 0.25);
                camOut.set(Math.sin(angle) * Math.cos(tilt), -Math.sin(tilt), Math.cos(angle) * Math.cos(tilt));
                const reach = 3.35;
                const distance = Math.min(reach, cameraWay(camTarget, camOut, reach, true));
                cam.position.addScaledVector(camOut, Math.max(0, distance - 0.15));
                const bed = lake.ground(cam.position.x, cam.position.z, ny);
                cam.position.y = Math.min(surface - 0.32, Math.max((bed ?? ny) + 0.35, cam.position.y));
                cam.lookAt(camTarget);
                if (distance < 1.25) avatar.group.visible = false;
            }
            if (!third || !avatar.group.visible) {
                cam.position.set(nx, eye, nz);
                cam.rotation.set(pitch, me.yaw, 0, 'YXZ');
            }
            immersion.depth = surface - cam.position.y;
        } else if (rideCam(cam, drawn, dt)) {
            // outside the bus or the train one sits in (rideview/)
        } else if (!third) {
            cam.position.set(nx, ny + boatLift + (car ? (car.spec.air ? TRUCK_EYE : 1.25) : EYE) - dip - (sitting.seat || !!seatedIn() || (trainRide.spot?.seat ?? -1) >= 0 ? SEATED_EYE : 0), nz);
            cam.rotation.set(pitch, ride || sk.on || pilot.flight || sledding.sled ? camYaw : me.yaw, 0, 'YXZ');
        } else {
            // on a swing the camera stays nearly where it hangs, and lets it go to and fro (swings/)
            const leaves = sitting.ride?.sway ?? 0, hangs = leaves > 0 && sitting.seat;
            if (hangs) Object.assign(sway, { x: hangs.x, y: hangs.y, z: hangs.z });
            sway.k += (leaves - sway.k) * Math.min(1, dt * 4);
            const still0 = sway.k > 0.001 ? sway.k : 0, cx = nx + (sway.x - nx) * still0, cz = nz + (sway.z - nz) * still0, cy = (sway.y - ny) * still0;
            // Look just past the trailing shoulder so the feet and the rail stay in sight.
            let shoulder = !reducedMotion.matches && chase && !BOARDS[sk.kind].bars ? .42 * chase : 0;
            // (no farther to the side than there is room: a wall there would have the camera in the rider's neck)
            if (shoulder > 0.01) shoulder = Math.min(shoulder, Math.max(0, cameraWay(camTarget.set(cx, ny + up - dip + lift + boatLift + cy, cz), camOut.set(Math.cos(camYaw), 0, -Math.sin(camYaw)), 1, true) - 0.25));
            camTarget.set(cx + shoulder * Math.cos(camYaw), ny + up - dip + lift + boatLift + cy, cz - shoulder * Math.sin(camYaw));
            const cp = Math.cos(pitch);
            const angle = camYaw + shoulder * .28 + truckView * .59, rise = CAM_UP - 1.5 + over - truckView * .54 - Math.sin(pitch) * camDist;
            const behindOne = (round: number) => camOut.set(Math.sin(angle + round) * camDist * cp, rise, Math.cos(angle + round) * camDist * cp);
            // (standing with a corner before one shoulder: a little round, so one is seen whole)
            const still = !car && Math.hypot(nx - stood.x, nz - stood.z) < 0.15 * dt + 1e-4 && Math.abs(wrapAngle(camYaw - stood.yaw)) + Math.abs(pitch - stood.pitch) < 0.1 * dt + 1e-4;
            Object.assign(stood, { x: nx, z: nz, yaw: camYaw, pitch });
            behindOne(swing(aside, still, (round) => {
                const far = behindOne(round).length();
                camOut.multiplyScalar(1 / far);
                return cameraWay(camTarget, camOut, camNow, true) >= camNow && shoulderWay(camTarget, camOut, camNow, SHOULDER) >= camNow;
            }, dt));
            // a wall between pulls it in (trunks, lamps and fences it passes; seeThrough cuts them away)
            const want = camOut.length();
            camOut.multiplyScalar(1 / want);
            camNow = towards(camNow, want, cameraWay(camTarget, camOut, want + 1, true), dt);
            cam.position.copy(camTarget).addScaledVector(camOut, camNow);
            const gy = heightAt(cam.position.x, cam.position.z);
            if (gy != null && cam.position.y < gy + 0.4) cam.position.y = gy + 0.4;
            // in the water the camera stays over it
            if (isSwim(me.anim)) { const l = lake.level(cam.position.x, cam.position.z, cam.position.y); if (l != null && cam.position.y < l + 0.5) cam.position.y = l + 0.5; }
            cam.lookAt(camTarget);
            if (bank) cam.rotateZ(bank);
            if (busCam(cam, camTarget) || planeCam(cam, camTarget)) avatar.group.visible = false;   // (the camera in the rider's head)
            else if ((close = tooClose(camNow, close))) avatar.group.visible = false;   // right against a wall: through one's own eyes
            behind = avatar.group.visible;
            if (car) avatar.group.visible = false;
        }
        const discTarget = followDisc(cam, dt, aimingDisc, !!f);
        if (discTarget) avatar.group.visible = false;
        tableSight.now = null;
        const atPool = poolCamera(cam, dt, fov);
        if (atPool) avatar.group.visible = false;
        if (shuffleCamera(cam, dt)) avatar.group.visible = false;
        if (bk.session) avatar.group.visible = false;
        if (bowlingCamera(cam, dt)) avatar.group.visible = false;
        if (bouleCamera(cam, dt)) avatar.group.visible = false;
        if (gymCamera(cam, dt)) { avatar.group.visible = true; behind = false; }
        if (pilot.liftCam(cam)) avatar.group.visible = false;
        if (selfie.on) {
            const f = { x: -Math.sin(me.yaw), y: 0, z: -Math.cos(me.yaw) };
            pin.at = phone.at = heldOut(drawn, me.yaw, pitch, cameraWay({ x: nx, y: ny + 1.4, z: nz }, f, ARM + 0.5), innerWidth, innerHeight);
        } else if (phone.was) pin.at = null;
        phone.was = selfie.on;
        if (pinCamera(cam)) avatar.group.visible = selfie.on;
        if (courtCam(cam)) avatar.group.visible = false;
        else if (!pin.at && !atPool && (Math.abs(cam.fov - fov) > 0.01 || (!boardLens && cam.fov !== fov))) {
            cam.fov = fov;
            cam.updateProjectionMatrix();
        }
        seeTick(behind && avatar.group.visible && !hudView.photo, cam.position, middle.set(nx, ny + 0.95 - dip, nz), dt, hudView.photo ? undefined : discTarget);
    });

    ctx.onUnmounted(() => {
        offTick();
        bikes.putOff = () => {};
        sk.forget(null);
        boardUi.prompt = ''; closePanel('board');
        canvas.removeEventListener('click', onClick);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('pointerdown', onPointer);
        if (body && rapier.world) body.dispose();
        avatar.dispose();
        glow?.dispose();
        rig.dispose();
        windFor(0);
        setTurn('');
        trampUi.prompt = ''; trampUi.on = false;
        skiUi.prompt = ''; skiUi.line = '';
        if (airFar) {
            const cam = three.camera as PerspectiveCamera;
            cam.far = airFar; cam.updateProjectionMatrix();
        }
        immersion.depth = 0; swimUi.suit = swimUi.offer = swimUi.down = swimUi.swimming = false; swimUi.air = AIR;
        swimUi.line = '';
        glideUi.prompt = ''; glideUi.black = 0;
    });

    const avatarSlot = new Group();
    avatarSlot.add(avatar.group);
    return () => <primitive object={avatarSlot} />;
});
