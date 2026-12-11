import { component } from 'sigx';
import { Canvas, useFrame } from '@sigx/three';
import { Physics } from '@sigx/three-rapier';
import { hud, me, teleport } from './state.ts';
import { save } from './storage.ts';
import { Search } from './search/Search.tsx';
import { fromUrl } from './search/index.ts';
import { connect, takeOver } from './net/net.ts';
import { fetchJoin, type Joined } from './net/join.ts';
import { savedLook } from './kuller/look.ts';
import { encodeLook } from './kuller/lookCode.ts';
import { AccountPanel } from './account/Account.tsx';
import { SignIn } from './account/SignIn.tsx';
import { account, canSignIn, fromGoogle, isAccount, loadAccount, onSignedIn } from './account/store.ts';
import { EnvironmentTick } from './sky/Environment.tsx';
import { Precipitation } from './sky/Precipitation.tsx';
import { Sky } from './sky/Sky.tsx';
import { Landmarks } from './world/Landmarks.tsx';
import { TileStreamer } from './world/TileStreamer.tsx';
import { Player } from './player/Player.tsx';
import { RemotePlayers } from './net/RemotePlayers.tsx';
import { Trains } from './trains/Trains.tsx';
import { Planes } from './planes/Planes.tsx';
import { TrainBoard } from './trains/TrainBoard.tsx';
import { Buses } from './buses/Buses.tsx';
import { BusStops } from './buses/BusStops.tsx';
import { BusBoard } from './buses/BusBoard.tsx';
import { PlaceTag } from './places/PlaceTag.tsx';
import { Shops } from './places/Shops.tsx';
import { Routine } from './places/Routine.tsx';
import { PlatformSign } from './trains/PlatformSign.tsx';
import { Commuters } from './commuters/Commuters.tsx';
import { Townsfolk } from './townsfolk/Townsfolk.tsx';
import { TouchControls } from './touch/TouchControls.tsx';
import { DPR, TOUCH } from './device.ts';
import { Deer } from './wildlife/Deer.tsx';
import { Boars } from './wildlife/Boars.tsx';
import { Rabbits } from './wildlife/Rabbits.tsx';
import { Birds } from './wildlife/Birds.tsx';
import { Creator } from './kuller/Creator.tsx';
import { Lekar } from './games/Lekar.tsx';
import { Bikes } from './bikes/Bikes.tsx';
import { BikePrompt } from './bikes/BikePrompt.tsx';
import { Chat } from './chat/Chat.tsx';
import { EmoteWheel } from './emotes/EmoteWheel.tsx';
import { creator, listenForCreatorKey } from './kuller/creatorState.ts';
import { PhysicsLoop } from './physics/loop.ts';
import { TrainColliders } from './physics/TrainColliders.tsx';
import { RemoteBodies } from './physics/RemoteBodies.tsx';
import { MoverBodies } from './physics/MoverBodies.tsx';
import { Props } from './physics/props/Props.tsx';
import { ParkedCars } from './parking/ParkedCars.tsx';
import { ParkedColliders } from './parking/ParkedColliders.tsx';
import { Cars } from './traffic/Cars.tsx';
import { CarColliders } from './traffic/CarColliders.tsx';
import { Voice } from './voice/Voice.tsx';
import { Ambience } from './ambience/Ambience.tsx';
import { FolkSounds } from './folksound/FolkSounds.tsx';
import { VoicePanel } from './voice/VoicePanel.tsx';
import { TownMap } from './map/Map.tsx';
import { ProbeDraw } from './probe.ts';
import { PROBE } from './physics/debug.ts';
import { Halls } from './hall/Halls.tsx';
import { HallHud } from './hall/HallHud.tsx';
import { Billboard } from './events/Billboard.tsx';
import { EventsView } from './events/EventsView.tsx';
import { Corner } from './hud/Corner.tsx';
import { Dock } from './hud/Dock.tsx';
import { Menu } from './hud/Menu.tsx';
import { Help } from './hud/Help.tsx';
import { Radio, RadioPanel, NowPlaying } from './radio/Radio.tsx';
import { CalmWatch, Hints, PhotoExit } from './hud/Calm.tsx';
import { view } from './hud/view.ts';
import { Meter, MeterProbe } from './meter/Meter.tsx';
import './hud/hud.css';

const Stats = component(() => {
    let frames = 0, acc = 0;
    useFrame((_, dt) => {
        frames++; acc += dt;
        if (acc >= 0.5) {
            hud.fps = Math.round(frames / acc); frames = 0; acc = 0;
            hud.pos = `${me.position.x.toFixed(0)}, ${(-me.position.z).toFixed(0)}`;
        }
    });
    return () => null;
});

function walkIn(name: string, j: Joined) {
    save('elmhood:name', name);
    hud.name = name;
    hud.joined = true;
    connect(name, j);
    // a link (?pos= / ?at=) wins; otherwise the saved position or the town centre (state.ts)
    fromUrl().then((h) => { if (h) teleport(h.x, h.z, h.yaw); });
}

const Join = component((ctx) => {
    const form = ctx.signal({ name: hud.name, busy: false, signIn: false, note: fromGoogle() });
    // signed in already (a session from before, or back from Google): as that account
    if (!account.info) void loadAccount().then(() => { if (isAccount()) form.name = account.info!.name; });
    onSignedIn((j) => walkIn(j.name, { kind: 'token', token: j.token, name: j.name, pid: j.pid, look: j.look }));
    ctx.onUnmounted(() => onSignedIn(null));
    const go = async (e: Event) => {
        e.preventDefault();
        const typed = form.name.trim().slice(0, 20);
        if (!typed || form.busy) return;
        // the Worker checks the name (packages/protocol/src/names.ts) and signs who we are
        form.busy = true;
        hud.joinError = '';
        const j = await fetchJoin(typed, savedLook() ? encodeLook(savedLook()!) : undefined);
        form.busy = false;
        if (j.kind === 'refused') { hud.joinError = j.error; return; }
        walkIn(j.kind === 'token' ? j.name : typed, j);
        void loadAccount();
    };
    return () => (
        <div class="join">
            <div class="card">
                <form class="join-name" onSubmit={go}>
                    <h1>Älmhult</h1>
                    <p class="muted">Walk the streets of Älmhult together.</p>
                    {form.note && <p>{form.note}</p>}
                    <input placeholder="Your name" maxLength={20} model={() => form.name} autofocus />
                    {hud.joinError && <p class="error">{hud.joinError}</p>}
                    <button type="submit" disabled={form.busy}>Walk in</button>
                </form>
                {canSignIn() && !isAccount() && (form.signIn ? <SignIn /> : <button class="sign-link" onClick={() => { form.signIn = true; }}>Har du ett konto? Logga in</button>)}
            </div>
        </div>
    );
});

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
                <button onClick={() => location.reload()}>Till startsidan</button>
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
// (hud/Dock.tsx), D under it the one open panel (boards, games, chat, radio, menu, help: hud/panels.ts),
// E bottom centre one prompt, F bottom left the voice chip. `calm` fades A, C and F while walking,
// `photo` hides everything (hud/view.ts). tools/scripts/hud-overlap.ts checks no two overlap.
const Hud = component(() => () => (
    <div class={`hud${TOUCH ? ' touch-ui' : ''}${view.calm ? ' calm' : ''}${view.photo ? ' photo' : ''}${view.perf ? (view.perfSmall ? ' perf perf-small' : ' perf') : ''}`}>
        <CalmWatch />
        <Corner />
        <Meter />
        <Dock />
        {hud.locked && hud.view === 'first' && <div class="crosshair" />}
        <Search />
        <TrainBoard />
        <BusBoard />
        <Lekar />
        <Chat />
        <BikePrompt />
        <Radio />
        <RadioPanel />
        <NowPlaying />
        <Menu />
        <Help />
        <AccountPanel />
        <EmoteWheel />
        <VoicePanel />
        <HallHud />
        <EventsView />
        <TownMap />
        <Hints />
        <PhotoExit />
        <div class="credit">© OpenStreetMap-bidragsgivare · Copernicus DEM</div>
    </div>
));

export const App = component((ctx) => {
    ctx.onUnmounted(listenForCreatorKey());
    return () => (
    <div class={view.photo ? 'app photo' : 'app'}>
        {/* the first time: make a figure before the game starts (kuller/Creator.tsx) */}
        {hud.joined && creator.first ? <Creator /> : hud.joined ? (
            <>
                <Canvas shadows="pcf" dpr={DPR} camera={{ fov: 65, near: 0.1, far: 1200, position: [0, 160, 10] }}>
                    <EnvironmentTick />
                    <Sky />
                    {/* paused: physics/loop.ts steps the world in a fixed order (docs/design/physics.md) */}
                    <Physics gravity={[0, -9.81, 0]} paused>
                        <PhysicsLoop />
                        <TileStreamer />
                        <TrainColliders />
                        <RemoteBodies />
                        <MoverBodies />
                        <CarColliders />
                        <ParkedColliders />
                        <Props />
                        <Billboard />
                        <Player />
                    </Physics>
                    <Landmarks />
                    <Precipitation />
                    <RemotePlayers />
                    <Bikes />
                    <Commuters />
                    <Townsfolk />
                    <Trains />
                    <Planes />
                    <Halls />
                    <Buses />
                    <BusStops />
                    <ParkedCars />
                    <Cars />
                    <PlatformSign />
                    <Shops />
                    <Routine />
                    <PlaceTag />
                    <Deer />
                    <Boars />
                    <Rabbits />
                    <Birds />
                    <Voice />
                    <Ambience />
                    <FolkSounds />
                    <Stats />
                    <MeterProbe />
                    {PROBE && <ProbeDraw />}
                </Canvas>
                {TOUCH && <TouchControls />}
                <Hud />
                {creator.open && <Creator />}
                {hud.replaced && <Replaced />}
                {hud.notice && !hud.out && <Notice />}
                {hud.out && <Out />}
            </>
        ) : <Join />}
    </div>
    );
});
