import './sky/worldShading.ts';   // first: it changes how every material is compiled
import { Entrances } from './games/Entrances.tsx';
import { component } from 'sigx';
import { Friends, FriendInvite } from './friends/Friends.tsx';
import { startFriends } from './friends/store.ts';
import { Report } from './safety/PlayerActions.tsx';
import { startSafety } from './safety/store.ts';
import { Canvas, useFrame } from '@sigx/three';
import { Physics } from '@sigx/three-rapier';
import { hud, me, teleport, travel } from './state.ts';
import { busy } from './games/state.ts';
import { save } from './storage.ts';
import { Search } from './search/Search.tsx';
import { fromUrl } from './search/index.ts';
import { connect, takeOver } from './net/net.ts';
import { keepPlaying, stopPlaying } from './net/back.ts';
import { doing, trouble } from './mobile/trouble.ts';
import { AccountPanel } from './account/Account.tsx';
import type { Joined } from './net/join.ts';
import { EnvironmentTick } from './sky/Environment.tsx';
import { Precipitation } from './sky/Precipitation.tsx';
import { Sky } from './sky/Sky.tsx';
import { FarLayer, MidLayer } from './world/mid/MidLayer.tsx';
import { LightGround } from './world/light/LightGround.tsx';
import { NoGround, sayNoGround } from './world/light/NoGround.tsx';
import { NewVersion } from './version/NewVersion.tsx';
import { FriendNotice } from './friends/FriendNotice.tsx';
import { TaskNotice } from './tasks/TaskNotice.tsx';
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
import { GraffitiWall } from './graffiti/Wall.tsx';
import { Konsert } from './konsert/Konsert.tsx';
import { KonsertHud } from './konsert/KonsertHud.tsx';
import { GraffitiPanel, GraffitiPrompt } from './graffiti/GraffitiHud.tsx';
import { BoardPicker, BoardPrompt, TrickBanner } from './skateboard/BoardHud.tsx';
import { RemotePlayers } from './net/RemotePlayers.tsx';
import { Trains } from './trains/Trains.tsx';
import { Planes } from './planes/Planes.tsx';
import { TrainBoard } from './trains/TrainBoard.tsx';
import { Buses } from './buses/Buses.tsx';
import { StopPlaces } from './buses/StopPlaces.tsx';
import { BusStops } from './buses/BusStops.tsx';
import { BusBoard } from './buses/BusBoard.tsx';
import { PlaceTag } from './places/PlaceTag.tsx';
import { Shops } from './places/Shops.tsx';
import { Routine } from './places/Routine.tsx';
import { PlatformSign } from './trains/PlatformSign.tsx';
import { PlatformClocks } from './trains/PlatformClocks.tsx';
import { Signals } from './trains/Signals.tsx';
import { Commuters } from './commuters/Commuters.tsx';
import { Heroes } from './heroes/Heroes.tsx';
import { Breath } from './world/Breath.tsx';
import { Contacts } from './world/Contacts.tsx';
import { Townsfolk } from './townsfolk/Townsfolk.tsx';
import { Snowmen } from './snowmen/Snowmen.tsx';
import { TouchControls } from './touch/TouchControls.tsx';
import { BASE_FOV } from './mobile/portrait.ts';
import { DPR, TOUCH } from './device.ts';
import { VIEW } from './config.ts';
import { Deer } from './wildlife/Deer.tsx';
import { Boars } from './wildlife/Boars.tsx';
import { Cats } from './wildlife/Cats.tsx';
import { Rabbits } from './wildlife/Rabbits.tsx';
import { Moose } from './wildlife/Moose.tsx';
import { Pets } from './pets/Pets.tsx';
import { Birds } from './wildlife/Birds.tsx';
import { Creator } from './kuller/Creator.tsx';
import { Lekar } from './games/Lekar.tsx';
import { GameBar } from './games/GameBar.tsx';
import { LeaveAsk } from './games/Leave.tsx';
import { Bikes } from './bikes/Bikes.tsx';
import { BikePrompt } from './bikes/BikePrompt.tsx';
import { Thrown } from './vehicles/Thrown.tsx';
import { VehiclePrompt } from './vehicles/VehiclePrompt.tsx';
import { SeatPrompt } from './seats/SeatPrompt.tsx';
import { NextStop } from './rideview/NextStop.tsx';
import { HallSeats } from './seats/HallSeats.tsx';
import { Toys } from './swings/Toys.tsx';
import { Swings } from './swings/Swings.tsx';
import { RidePrompt } from './trains/RidePrompt.tsx';
import { BusBodies } from './buses/BusBodies.tsx';
import { GlideHud } from './glide/GlideHud.tsx';
import { LinbanaHud } from './paradis/LinbanaHud.tsx';
import { PortalHud } from './paradis/PortalHud.tsx';
import { FlygHud } from './flyg/PortalHud.tsx';
import { GlideSite } from './glide/Site.tsx';
import { Minigolf } from './minigolf/Minigolf.tsx';
import { MinigolfHud } from './minigolf/MinigolfHud.tsx';
import { Court } from './court/Court.tsx';
import { CourtHud } from './court/CourtHud.tsx';
import { Pingis } from './pingis/Pingis.tsx';
import { PingisHud } from './pingis/PingisHud.tsx';
import { Hall } from './badminton/Hall.tsx';
import { BadHud } from './badminton/BadHud.tsx';
import { Pool } from './pool/Pool.tsx';
import { PoolHud } from './pool/PoolHud.tsx';
import { Shuffle } from './shuffle/Shuffle.tsx';
import { ShuffleHud } from './shuffle/ShuffleHud.tsx';
import { Basket } from './basket/Basket.tsx';
import { BasketHud } from './basket/BasketHud.tsx';
import { Bowling } from './bowling/Bowling.tsx';
import { BowlingHud } from './bowling/BowlingHud.tsx';
import { Boule } from './boule/Boule.tsx';
import { BouleHud } from './boule/BouleHud.tsx';
import { Arcade } from './arcade/Arcade.tsx';
import { ArcadeHud } from './arcade/ArcadeHud.tsx';
import { Chat } from './chat/Chat.tsx';
import { EmoteWheel } from './emotes/EmoteWheel.tsx';
import { creator, listenForCreatorKey } from './kuller/creatorState.ts';
import { isHeldBack } from './account/members.ts';
import { PhysicsLoop } from './physics/loop.ts';
import { TrainColliders } from './physics/TrainColliders.tsx';
import { RemoteBodies } from './physics/RemoteBodies.tsx';
import { MoverBodies } from './physics/MoverBodies.tsx';
import { Props } from './physics/props/Props.tsx';
import { ParkedCars } from './parking/ParkedCars.tsx';
import { ParkedColliders } from './parking/ParkedColliders.tsx';
import { Cars } from './traffic/Cars.tsx';
import { startTraffic } from './traffic/store.ts';
import { TaxiBodies } from './taxi/TaxiBodies.tsx';
import { Trips } from './taxi/Trips.tsx';
import { TaxiLine, TaxiOffer, TaxiPrompt } from './taxi/TaxiHud.tsx';
import { CarColliders } from './traffic/CarColliders.tsx';
import { CrossingColliders } from './crossings/CrossingColliders.tsx';
import { Crossings } from './crossings/Crossings.tsx';
import { Voice } from './voice/Voice.tsx';
import { Ambience } from './ambience/Ambience.tsx';
import { FolkSounds } from './folksound/FolkSounds.tsx';
import { VoicePanel } from './voice/VoicePanel.tsx';
import { AdventureHud, AdventurePanel } from './adventure/AdventureHud.tsx';
import { Say } from './hud/Say.tsx';
import { SvampForest } from './svamp/Forest.tsx';
import { AdventureWorld } from './adventure/World.tsx';
import { Snags } from './adventure/Snags.tsx';
import { TownMap } from './map/Map.tsx';
import { AfterGame, Hub } from './games/Hub.tsx';
import { GameLobby } from './games/GameLobby.tsx';
import './discgolf/lobby.tsx';
import './games/hideLobby.tsx';
import './minigolf/lobby.tsx';
import './court/lobby.tsx';
import './court/hockeyLobby.tsx';
import './badminton/lobby.tsx';
import './pingis/lobby.tsx';
import './pool/lobby.tsx';
import './shuffle/lobby.tsx';
import './basket/lobby.tsx';
import './bowling/lobby.tsx';
import './boule/lobby.tsx';
import { installProbe, ProbeDraw } from './probe.ts';
import { PROBE } from './physics/debug.ts';
import { NO_LONGER, stands, whenStanding } from './start/standing.ts';
import { reached } from './start/times.ts';
import { Halls } from './hall/Halls.tsx';
import { Elljus } from './elljus/Elljus.tsx';
import { Rinks } from './skating/Rinks.tsx';
import { Mtb } from './mtb/Mtb.tsx';
import { Courses } from './discgolf/course/Courses.tsx';
import { Linbana } from './paradis/Linbana.tsx';
import { SelfieCamera, SelfieHud } from './selfie/Selfie.tsx';
import { Swim } from './swim/Swim.tsx';
import { Boat } from './boat/Boat.tsx';
import { Balloon } from './balloon/Balloon.tsx';
import { SwimHud } from './swim/SwimHud.tsx';
import { MoosePark } from './wildlife/MoosePark.tsx';
import { TameHud } from './wildlife/TameHud.tsx';
import { Trampolines } from './trampoline/Trampolines.tsx';
import { TrampolineHud } from './trampoline/TrampolineHud.tsx';
import { WaterskiHud } from './waterski/WaterskiHud.tsx';
import { Waterski } from './waterski/Waterski.tsx';
import { Portal } from './paradis/Portal.tsx';
import { FlygPortal } from './flyg/Portal.tsx';
import { Lifts } from './lift/Lifts.tsx';
import { DiscGolf } from './discgolf/DiscGolf.tsx';
import { HallHud } from './hall/HallHud.tsx';
import { Screens } from './hall/Screens.tsx';
import { ScreenHud } from './hall/ScreenHud.tsx';
import { History } from './hall/History.tsx';
import { HistoryView } from './hall/HistoryView.tsx';
import { Billboard } from './events/Billboard.tsx';
import { Halsning } from './halsning/Halsning.tsx';
import { Brollopsdag } from './brollopsdag/Brollopsdag.tsx';
import { EventsView } from './events/EventsView.tsx';
import { Corner } from './hud/Corner.tsx';
import { Dock } from './hud/Dock.tsx';
import { Menu } from './hud/Menu.tsx';
import { Help } from './hud/Help.tsx';
import { Radio, RadioPanel, NowPlaying } from './radio/Radio.tsx';
import { Music, MusicPanel, MusicNow } from './music/Music.tsx';
import { CalmWatch, Hints, PhotoExit } from './hud/Calm.tsx';
import { view } from './hud/view.ts';
import { rideView } from './rideview/state.ts';
import { Meter, MeterProbe } from './meter/Meter.tsx';
import { CREDITS } from './credits.ts';
import './hud/hud.css';

installProbe(); // the game's hooks on window.__elmhood with ?probe=1 (the browser check), else nothing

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
        if (hasTile(tileId(Math.floor(h.x / 250), Math.floor(-h.z / 250))) !== false) { teleport(h.x, h.z, h.yaw, h.beside ? 'beside' : undefined); return; }
        // between the towns: where light ground can be is known once the far blocks' index is here (a moment
        // after the start); then on clear ground (not on the rails or in a lake), as a jump from the map
        const from = { x: me.position.x, z: me.position.z };
        for (let i = 0; i < 20 && !light.far; i++) await new Promise((r) => setTimeout(r, 250));
        // not late: never after the player has jumped, walked off or gone into a game meanwhile
        if (travel.target || busy() || Math.hypot(me.position.x - from.x, me.position.z - from.z) > 1) return;
        if (!landsAt(h.x, h.z)) { sayNoGround(); return; }
        teleport(h.x, h.z, h.yaw, 'spot');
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
    <div class={`hud${TOUCH ? ' touch-ui' : ''}${view.calm ? ' calm' : ''}${view.photo ? ' photo' : ''}${view.perf ? (view.perfSmall ? ' perf perf-small' : ' perf') : ''}`}>
        <CalmWatch />
        <Corner />
        <Meter />
        <Dock />
        {hud.locked && hud.view === 'first' && !rideView.on && <div class="crosshair" />}
        <Search />
        <TrainBoard />
        <BusBoard />
        <GameBar />
        <LeaveAsk />
        <Lekar />
        <AfterGame />
        <Chat />
        <BikePrompt />
        <BoardPrompt />
        <BoardPicker />
        <TrickBanner />
        <VehiclePrompt />
        <SeatPrompt />
        <NextStop />
        <RidePrompt />
        <GlideHud />
        <LinbanaHud />
        <GraffitiPrompt />
        <KonsertHud />
        <GraffitiPanel />
        <TrampolineHud />
        <WaterskiHud />
        <SwimHud />
        <TameHud />
        <TaxiPrompt />
        <TaxiLine />
        <TaxiOffer />
        <PortalHud />
        <FlygHud />
        <NoGround />
        <NewVersion />
        <TaskNotice />
        <FriendNotice />
        <MinigolfHud />
        <CourtHud />
        <PingisHud />
        <BadHud />
        <PoolHud />
        <ShuffleHud />
        <BasketHud />
        <BowlingHud />
        <BouleHud />
        <ArcadeHud />
        <Radio />
        <RadioPanel />
        <NowPlaying />
        <Music />
        <MusicPanel />
        <MusicNow />
        <Menu />
        <Help />
        <AccountPanel />
        <EmoteWheel />
        <VoicePanel />
        <AdventureHud />
        <AdventurePanel />
        <Say />
        <HallHud />
        <ScreenHud />
        <EventsView />
        <HistoryView />
        <TownMap />
        <Hub />
        <GameLobby />
        <Friends />
        <FriendInvite />
        <Report />
        <Hints />
        <PhotoExit />
        <SelfieHud />
        <div class="credit">{CREDITS}</div>
    </div>
));

/** What the player can do without until they stand (start/standing.ts), in the order they run each frame (the parked cars
 *  before the traffic, which adds the cars that drive). Each comes by itself: some take long to make. */
const LATER = [
    () => <ParkedCars key="ParkedCars" />,
    () => <Cars key="Cars" />,
    () => <Trips key="Trips" />,
    () => <Buses key="Buses" />,
    () => <Thrown key="Thrown" />,
    () => <BusStops key="BusStops" />,
    () => <Crossings key="Crossings" />,
    () => <PlatformSign key="PlatformSign" />,
    () => <PlatformClocks key="PlatformClocks" />,
    () => <Signals key="Signals" />,
    () => <Shops key="Shops" />,
    () => <Routine key="Routine" />,
    () => <PlaceTag key="PlaceTag" />,
    () => <Swings key="Swings" />,
    () => <Toys key="Toys" />,
    () => <Deer key="Deer" />,
    () => <Boars key="Boars" />,
    () => <Rabbits key="Rabbits" />,
    () => <Moose key="Moose" />,
    () => <Cats key="Cats" />,
    () => <Birds key="Birds" />,
    () => <Ambience key="Ambience" />,
    () => <FolkSounds key="FolkSounds" />,
    () => <Halsning key="Halsning" />,
];
const Later = component((ctx) => {
    const s = ctx.signal({ n: 0 });
    const late = setTimeout(() => stands(false), NO_LONGER);
    ctx.onUnmounted(() => clearTimeout(late));
    // (the first steps come before them, and they apart: a slow phone has the ground round the player to make too)
    let next = Infinity;
    // (the cars' roads are on their way meanwhile, so the street isn't empty for long)
    whenStanding(() => { next = performance.now() + 1500; startTraffic(); });
    useFrame(() => { const now = performance.now(); if (now >= next && s.n < LATER.length) { s.n++; next = now + 100; } });
    return () => <>{LATER.slice(0, s.n).map((make) => make())}</>;
});

/** Says that the world is loading from now on (hudState.ts): it isn't while a new player makes their figure. */
const WorldOn = component((ctx) => {
    hud.world = true;
    ctx.onUnmounted(() => { hud.world = false; });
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
    return () => (
        // the first time: make a figure before the game starts (kuller/Creator.tsx)
        creator.first && !isHeldBack() ? <Creator /> : (
            <>
                <WorldOn />
                {/* high-performance: a laptop with two graphics cards draws the town on the stronger one
                    (sigx keeps its antialias: true); a phone or a one-card computer has nothing to choose */}
                <Canvas shadows="pcf" dpr={DPR} gl={{ powerPreference: 'high-performance' }} camera={{ fov: BASE_FOV, near: 0.1, far: VIEW + 200, position: [0, 160, 10] }}>
                    <EnvironmentTick />
                    <ShadersAhead />
                    <Sky />
                    {/* paused: physics/loop.ts steps the world in a fixed order (docs/design/physics.md) */}
                    <Physics gravity={[0, -9.81, 0]} paused>
                        <PhysicsLoop />
                        <TileStreamer />
                        <TrainColliders />
                        <RemoteBodies />
                        <MoverBodies />
                        <CarColliders />
                        <TaxiBodies />
                        <CrossingColliders />
                        <Lifts />
                        <BusBodies />
                        <StopPlaces />
                        <ParkedColliders />
                        <Props />
                        <Billboard />
                        <Elljus />
                        <Rinks />
                        <Swim />
                        <Boat />
                        <Balloon />
                        <Konsert />
                        <Skateparks />
                        <GraffitiWall />
                        <Mtb />
                        <Courses />
                        <Linbana />
                        <Portal />
                        <FlygPortal />
                        <MoosePark />
                        <GlideSite />
                        <Minigolf />
                        <Court />
                        <Pingis />
                        <Hall />
                        <Pool />
                        <Shuffle />
                        <Basket />
                        <Bowling />
                        <Boule />
                        <Arcade />
                        <Player />
                        {/* after the player: the rope ends in the hands as they are in this frame */}
                        <Waterski />
                        <LightGround />
                    </Physics>
                    <Landmarks />
                    <HallSeats />
                    <MidLayer />
                    <FarLayer />
                    <Precipitation />
                    <RemotePlayers />
                    <Pets />
                    <Trampolines />
                    <SelfieCamera />
                    <Bikes />
                    <Commuters />
                    <Heroes />
                    <Brollopsdag />
                    <AdventureWorld />
                    <Snags />
                    <Townsfolk />
                    <Snowmen />
                    <SvampForest />
                    <Trains />
                    <Contacts />
                    <Breath />
                    <Planes />
                    <Halls />
                    <Screens />
                    <History />
                    <DiscGolf />
                    <Entrances />
                    <Voice />
                    <Later />
                    <Stats />
                    <MeterProbe />
                    {PROBE && <ProbeDraw />}
                </Canvas>
                <TouchControls />
                <Hud />
                {creator.open && <Creator />}
                {hud.replaced && <Replaced />}
                {hud.notice && !hud.out && <Notice />}
                {hud.out && <Out />}
            </>
        )
    );
});
