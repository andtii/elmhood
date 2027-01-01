import './sky/worldShading.ts';   // first: it changes how every material is compiled
import { component, signal } from 'sigx';
import { startFriends } from './friends/store.ts';
import { startSafety } from './safety/store.ts';
import { Canvas, useFrame } from '@sigx/three';
import { Physics } from '@sigx/three-rapier';
import { hud, me, teleport, travel } from './state.ts';
import { busy } from './games/state.ts';
import { save } from './storage.ts';
import { fromUrl } from './search/index.ts';
import { connect, takeOver } from './net/net.ts';
import { keepPlaying, stopPlaying } from './net/back.ts';
import { doing, trouble } from './mobile/trouble.ts';
import type { Joined } from './net/join.ts';
import { EnvironmentTick } from './sky/Environment.tsx';
import { Sky } from './sky/Sky.tsx';
import { FarLayer, MidLayer } from './world/mid/MidLayer.tsx';
import { LightGround } from './world/light/LightGround.tsx';
import { NoGround, sayNoGround } from './world/light/NoGround.tsx';
import { NewVersion } from './version/NewVersion.tsx';
import { landsAt } from './world/light/lightPlan.ts';
import { light } from './world/light/state.ts';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { hasTile, loadAhead } from './world/tileIndex.ts';
import { workerAhead } from './world/tileWorker.ts';
import { Landmarks } from './world/Landmarks.tsx';
import { ShadersAhead } from './world/ShadersAhead.tsx';
import { TileStreamer } from './world/TileStreamer.tsx';
import { Player } from './player/Player.tsx';
import { Skateparks } from './skateboard/Park.tsx';
import { RemotePlayers } from './net/RemotePlayers.tsx';
import { StopPlaces } from './buses/StopPlaces.tsx';
import { TouchControls } from './touch/TouchControls.tsx';
import { BASE_FOV } from './mobile/portrait.ts';
import { DPR, SMOOTH, TOUCH } from './device.ts';
import { hands } from './input/playing.ts';
import { VIEW } from './config.ts';
import { Creator } from './kuller/Creator.tsx';
import { creator, listenForCreatorKey } from './kuller/creatorState.ts';
import { isHeldBack } from './account/members.ts';
import { PhysicsLoop } from './physics/loop.ts';
import { TrainColliders } from './physics/TrainColliders.tsx';
import { RemoteBodies } from './physics/RemoteBodies.tsx';
import { Props } from './physics/props/Props.tsx';
import { PROBE } from './physics/debug.ts';
import { NO_LONGER, stands } from './start/standing.ts';
import { Late, restWhenStanding, Turn } from './start/later.tsx';
import { reached } from './start/times.ts';
import { Halls } from './hall/Halls.tsx';
import { Rinks } from './skating/Rinks.tsx';
import { Swim } from './swim/Swim.tsx';
import { Lifts } from './lift/Lifts.tsx';
import { TunnelEyes } from './player/TunnelEyes.tsx';
import { Corner } from './hud/Corner.tsx';
import { Dock } from './hud/Dock.tsx';
import { view } from './hud/view.ts';
import { rideView } from './rideview/state.ts';
import { CREDITS } from './credits.ts';
import './hud/hud.css';

// the game's hooks on window.__elmhood with ?probe=1 (the browser check), else nothing of it is even fetched
const probe = signal({ on: false });
let probed: typeof import('./probe.ts') | null = null;
if (PROBE) void import('./probe.ts').then((m) => { m.installProbe(); probed = m; probe.on = true; });
/** Lets the probe stop the drawing, once it is here. */
const Probed = component(() => () => { return probe.on && probed ? <probed.ProbeDraw /> : null; });

const Stats = component(() => {
    let frames = 0, acc = 0, drawn = 0;
    useFrame((_, dt) => {
        if (drawn < 2 && ++drawn === 2) reached('picture');   // (the frame before this one was drawn)
        frames++; acc += dt;
        if (acc >= 0.5) {
            hud.fps = Math.round(frames / acc); frames = 0; acc = 0;
            hud.pos = `${me.position.x.toFixed(0)}, ${(-me.position.z).toFixed(0)}`;
        }
    });
    return () => null;
});

export function walkIn(name: string, j: Joined) {
    if (hud.joined) return; // in already: a second connection as the same player would put out the first
    save('elmhood:name', name);
    hud.name = name;
    hud.joined = true;
    // if the page starts over from here on, the next one goes straight back in
    keepPlaying(() => ({ errors: trouble.errors, doing: doing() }));
    connect(name, j);
    // a link (?pos= / ?at=) wins; otherwise the saved position or the town centre (state.ts)
    // a link between the towns has no ground to land on yet: said, not made (check pages, ?probe=1, may: their pictures)
    fromUrl().then(async (h) => {
        if (!h) return;
        // in a town (or one whose list is on its way): at once, as ever
        if (hasTile(tileId(Math.floor(h.x / 250), Math.floor(-h.z / 250))) !== false) { teleport(h.x, h.z, h.yaw, h.beside ? 'beside' : undefined, undefined, undefined, h.pitch); return; }
        // between the towns: where light ground can be is known once the far blocks' index is here (a moment
        // after the start); then on clear ground (not on the rails or in a lake), as a jump from the map
        const from = { x: me.position.x, z: me.position.z };
        for (let i = 0; i < 20 && !light.far; i++) await new Promise((r) => setTimeout(r, 250));
        // not late: never after the player has jumped, walked off or gone into a game meanwhile
        if (travel.target || busy() || Math.hypot(me.position.x - from.x, me.position.z - from.z) > 1) return;
        if (!landsAt(h.x, h.z)) { sayNoGround(); return; }
        teleport(h.x, h.z, h.yaw, 'spot', undefined, undefined, h.pitch);
    });
}

/** The same player joined in another window or tab: that one plays now. */
const Replaced = component(() => () => (
    <div class="join over">
        <div class="card">
            <h1>Du spelar i ett annat fönster</h1>
            <p class="muted">Älmhult är öppet i en annan flik eller ett annat fönster med samma spelare.</p>
            <button onClick={() => takeOver()}>Spela här</button>
        </div>
    </div>
));

/** Refused on a reconnect: put out by a moderator, or not signed in any more. */
const Out = component(() => {
    document.exitPointerLock?.();
    return () => (
        <div class="join over">
            <div class="card" role="alertdialog" aria-label="Du är inte med i spelet längre">
                <h1>Älmhult</h1>
                <p class="muted">{hud.out}</p>
                <button onClick={() => { stopPlaying(); location.reload(); }}>Till startsidan</button>
            </div>
        </div>
    );
});

/** Something a moderator did to this player (a new name). */
const Notice = component(() => () => (
    <div class="join over">
        <div class="card">
            <h1>Från Elmhood</h1>
            <p class="muted">{hud.notice}</p>
            <button onClick={() => { hud.notice = ''; }}>Okej</button>
        </div>
    </div>
));

// The HUD, by zones (the design: one slot per thing, nothing placed by hand): A top left you
// (hud/Corner.tsx), B top centre one banner (games, halls), C top right the toolbar
// (hud/Dock.tsx), D under it the one open panel (boards, games, chat, radio, music, menu, help: hud/panels.ts),
// E bottom centre one prompt, F bottom left the voice chip. `calm` fades A, C and F while walking,
// `photo` hides everything (hud/view.ts). tools/scripts/hud-overlap.ts checks no two overlap.
const Hud = component(() => () => (
    <div class={`hud${TOUCH ? ' touch-ui' : ''}${hands() === 'pad' ? ' pad-ui' : ''}${view.calm ? ' calm' : ''}${view.photo ? ' photo' : ''}${view.perf ? (view.perfSmall ? ' perf perf-small' : ' perf') : ''}`}>
        <Late of="CalmWatch" />
        <Corner />
        <Late of="Meter" />
        <Dock />
        {hud.locked && hud.view === 'first' && !rideView.on && <div class="crosshair" />}
        <Late of="Search" />
        <Late of="TrainBoard" />
        <Late of="BusBoard" />
        <Late of="GameBar" />
        <Late of="LeaveAsk" />
        <Late of="Lekar" />
        <Late of="AfterGame" />
        <Late of="Chat" />
        <Late of="BikePrompt" />
        <Late of="BoardPrompt" />
        <Late of="BoardPicker" />
        <Late of="TrickBanner" />
        <Late of="VehiclePrompt" />
        <Late of="SeatPrompt" />
        <Late of="NextStop" />
        <Late of="RidePrompt" />
        <Late of="GlideHud" />
        <Late of="LinbanaHud" />
        <Late of="GraffitiPrompt" />
        <Late of="FiskePrompt" />
        <Late of="FiskeHud" />
        <Late of="GymPrompt" />
        <Late of="GrillPrompt" />
        <Late of="GymHud" />
        <Late of="KonsertHud" />
        <Late of="GraffitiPanel" />
        <Late of="TrampolineHud" />
        <Late of="WaterskiHud" />
        <Late of="SwimHud" />
        <Late of="TameHud" />
        <Late of="TaxiPrompt" />
        <Late of="TaxiLine" />
        <Late of="TaxiOffer" />
        <Late of="TaxiFriends" />
        <Late of="PortalHud" />
        <Late of="StrandHud" />
        <Late of="FlygHud" />
        <Late of="BmxHud" />
        <NoGround />
        <NewVersion />
        <Late of="TaskNotice" />
        <Late of="FriendNotice" />
        <Late of="MinigolfHud" />
        <Late of="CourtHud" />
        <Late of="PingisHud" />
        <Late of="BadHud" />
        <Late of="LiveHud" />
        <Late of="PoolHud" />
        <Late of="ShuffleHud" />
        <Late of="BasketHud" />
        <Late of="BowlingHud" />
        <Late of="BouleHud" />
        <Late of="ArcadeHud" />
        <Late of="Radio" />
        <Late of="RadioPanel" />
        <Late of="NowPlaying" />
        <Late of="Music" />
        <Late of="MusicPanel" />
        <Late of="MusicNow" />
        <Late of="Menu" />
        <Late of="Help" />
        <Late of="AccountPanel" />
        <Late of="EmoteWheel" />
        <Late of="VoicePanel" />
        <Late of="AdventureHud" />
        <Late of="AdventurePanel" />
        <Late of="Say" />
        <Late of="HallHud" />
        <Late of="ScreenHud" />
        <Late of="EventsView" />
        <Late of="HistoryView" />
        <Late of="TownMap" />
        <Late of="Hub" />
        <Late of="GameLobby" />
        <Late of="Friends" />
        <Late of="FriendInvite" />
        <Late of="Report" />
        <Late of="Hints" />
        <Late of="PhotoExit" />
        <Late of="SelfieHud" />
        <div class="credit">{CREDITS}</div>
    </div>
));

/** Says that the world is loading from now on (hudState.ts): it isn't while a new player makes their figure. */
const WorldOn = component((ctx) => {
    hud.world = true;
    const late = setTimeout(() => stands(false), NO_LONGER);
    ctx.onUnmounted(() => { hud.world = false; clearTimeout(late); });
    return () => null;
});

/** The game, once the player has walked in (App.tsx loads this module then). */
export const Game = component((ctx) => {
    ctx.onUnmounted(listenForCreatorKey());
    // what the ground under the player takes, begun before the world is there for it (the physics engine is on its way)
    workerAhead();
    const at = tileOfWorld(me.position.x, me.position.z);
    loadAhead(tileId(at.tx, at.ty));
    startFriends();
    startSafety();
    restWhenStanding();
    return () => (
        // the first time: make a figure before the game starts (kuller/Creator.tsx)
        creator.first && !isHeldBack() ? <Creator /> : (
            <>
                <WorldOn />
                {/* high-performance: a laptop with two graphics cards draws the town on the stronger one
                    (sigx keeps its antialias: true); a phone or a one-card computer has nothing to choose */}
                <Canvas shadows="pcf" dpr={DPR} gl={{ powerPreference: 'high-performance', antialias: SMOOTH }} camera={{ fov: BASE_FOV, near: 0.1, far: VIEW + 200, position: [0, 160, 10] }}>
                    <Turn n={-1} />
                    <EnvironmentTick />
                    <ShadersAhead />
                    <Sky />
                    {/* paused: physics/loop.ts steps the world in a fixed order (docs/design/physics.md) */}
                    <Physics gravity={[0, -9.81, 0]} paused>
                        <PhysicsLoop />
                        <TileStreamer />
                        <TrainColliders />
                        <RemoteBodies />
                        <Late of="MoverBodies" before />
                        <Late of="CarColliders" before />
                        <Late of="TaxiBodies" before />
                        <Late of="RefuseBody" before />
                        <Late of="CrossingColliders" before />
                        <Lifts />
                        <TunnelEyes />
                        <Late of="BusBodies" before />
                        <StopPlaces />
                        <Late of="ParkedColliders" before />
                        <Props />
                        <Late of="Billboard" before />
                        <Late of="Elljus" before />
                        <Rinks />
                        <Swim />
                        <Late of="Boat" before />
                        <Late of="Balloon" before />
                        <Late of="Field" before />
                        <Late of="Airplane" before />
                        <Late of="Konsert" before />
                        <Skateparks />
                        <Late of="GraffitiWall" before />
                        <Late of="Fiske" before />
                        <Late of="Track" before />
                        <Late of="Trucks" before />
                        <Late of="Power" before />
                        <Late of="Mtb" before />
                        <Late of="Courses" before />
                        <Late of="Linbana" before />
                        <Late of="Grill" before />
                        <Late of="DogBath" before />
                        <Late of="Portal" before />
                        <Late of="Strand" before />
                        <Late of="FlygPortal" before />
                        <Late of="BmxPortal" before />
                        <Late of="MoosePark" before />
                        <Late of="GlideSite" before />
                        <Late of="Taxas" before />
                        <Late of="Minigolf" before />
                        <Late of="Court" before />
                        <Late of="Pingis" before />
                        <Late of="Hall" before />
                        <Late of="Match" before />
                        <Late of="Pool" before />
                        <Late of="Shuffle" before />
                        <Late of="Basket" before />
                        <Late of="Bowling" before />
                        <Late of="Boule" before />
                        <Late of="Arcade" before />
                        <Turn n={0} />
                        <Player />
                        {/* after the player: the rope ends in the hands as they are in this frame */}
                        <Late of="Waterski" />
                        <LightGround />
                    </Physics>
                    <Landmarks />
                    <Late of="HallSeats" />
                    <MidLayer />
                    <FarLayer />
                    <Late of="Precipitation" />
                    <RemotePlayers />
                    <Late of="Pets" />
                    <Late of="Trampolines" />
                    <Late of="KitBushes" />
                    <Late of="SelfieCamera" />
                    <Late of="Bikes" />
                    <Late of="Commuters" />
                    <Late of="Heroes" />
                    <Late of="AdventureWorld" />
                    <Late of="Snags" />
                    <Late of="Townsfolk" />
                    <Late of="Snowmen" />
                    <Late of="SvampForest" />
                    <Late of="Trains" />
                    <Late of="Contacts" />
                    <Late of="Breath" />
                    <Late of="Planes" />
                    <Late of="Iss" />
                    <Halls />
                    <Late of="Screens" />
                    <Late of="History" />
                    <Late of="DiscGolf" />
                    <Late of="Entrances" />
                    <Late of="Voice" />
                    <Late of="Later" />
                    <Stats />
                    <Late of="MeterProbe" />
                    {PROBE && <Probed />}
                </Canvas>
                <TouchControls />
                <Hud />
                <Late of="Follow" />
                {creator.open && <Creator />}
                {hud.replaced && <Replaced />}
                {hud.notice && !hud.out && <Notice />}
                {hud.out && <Out />}
            </>
        )
    );
});
