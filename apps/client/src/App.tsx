import { component } from 'sigx';
import { Canvas, useFrame } from '@sigx/three';
import { Physics } from '@sigx/three-rapier';
import { hud, me, resetPosition, teleport } from './state.ts';
import { Search } from './search/Search.tsx';
import { fromUrl } from './search/index.ts';
import { connect, takeOver } from './net/net.ts';
import { fetchJoin } from './net/join.ts';
import { savedLook } from './kuller/look.ts';
import { encodeLook } from './kuller/lookCode.ts';
import { Sky } from './world/Sky.tsx';
import { TileStreamer } from './world/TileStreamer.tsx';
import { Player } from './player/Player.tsx';
import { RemotePlayers } from './net/RemotePlayers.tsx';
import { Trains } from './trains/Trains.tsx';
import { Planes } from './planes/Planes.tsx';
import { TrainBoard } from './trains/TrainBoard.tsx';
import { Buses } from './buses/Buses.tsx';
import { BusStops } from './buses/BusStops.tsx';
import { BusBoard } from './buses/BusBoard.tsx';
import { PlatformSign } from './trains/PlatformSign.tsx';
import { Commuters } from './commuters/Commuters.tsx';
import { TouchControls } from './touch/TouchControls.tsx';
import { DPR, TOUCH } from './device.ts';
import { Deer } from './wildlife/Deer.tsx';
import { Boars } from './wildlife/Boars.tsx';
import { Rabbits } from './wildlife/Rabbits.tsx';
import { Birds } from './wildlife/Birds.tsx';
import { Creator } from './kuller/Creator.tsx';
import { FigureButton } from './kuller/FigureButton.tsx';
import { Lekar } from './games/Lekar.tsx';
import { EmoteWheel } from './emotes/EmoteWheel.tsx';
import { creator, listenForCreatorKey } from './kuller/creatorState.ts';
import { PhysicsLoop } from './physics/loop.ts';
import { TrainColliders } from './physics/TrainColliders.tsx';
import { RemoteBodies } from './physics/RemoteBodies.tsx';
import { MoverBodies } from './physics/MoverBodies.tsx';
import { Props } from './physics/props/Props.tsx';
import { Cars } from './traffic/Cars.tsx';
import { CarColliders } from './traffic/CarColliders.tsx';
import { Voice } from './voice/Voice.tsx';
import { VoicePanel } from './voice/VoicePanel.tsx';
import { TownMap } from './map/Map.tsx';
import { ProbeDraw } from './probe.ts';
import { PROBE } from './physics/debug.ts';
import { Halls } from './hall/Halls.tsx';
import { HallHud } from './hall/HallHud.tsx';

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

const Join = component((ctx) => {
    const form = ctx.signal({ name: hud.name, busy: false });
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
        const name = j.kind === 'token' ? j.name : typed;
        localStorage.setItem('elmhood:name', name);
        hud.name = name;
        hud.joined = true;
        connect(name, j);
        // a link (?pos= / ?at=) wins; otherwise the saved position or the town centre (state.ts)
        fromUrl().then((h) => { if (h) teleport(h.x, h.z, h.yaw); });
    };
    return () => (
        <div class="join">
            <form class="card" onSubmit={go}>
                <h1>Älmhult</h1>
                <p class="muted">Walk the streets of Älmhult together.</p>
                <input placeholder="Your name" maxLength={20} model={() => form.name} autofocus />
                {hud.joinError && <p class="error">{hud.joinError}</p>}
                <button type="submit" disabled={form.busy}>Walk in</button>
            </form>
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

const Hud = component(() => () => (
    <div class="hud">
        <div class="bar">
            <span class={hud.connected ? 'dot on' : 'dot'} />
            {hud.connected ? `${hud.players} online` : 'offline'} · tile {hud.tile} · {hud.pos} · {hud.fps} fps
            <button class="reset" title="Forget the saved position and go back to the town centre" onClick={() => resetPosition()}>↺ Town centre</button>
        </div>
        {!TOUCH && !hud.locked && <div class="help">Click to steer with the mouse · Enter go to address · W walk · A/D turn · S turn round · Shift run · Space jump · V camera · E emotes · R pick up / throw · F fly (Space/C up/down) · Q hold to talk · T trains · B buses · M map · Esc release mouse</div>}
        {hud.locked && hud.view === 'first' && <div class="crosshair" />}
        <Search />
        <TrainBoard />
        <BusBoard />
        <Lekar />
        <FigureButton />
        <EmoteWheel />
        <VoicePanel />
        <HallHud />
        <TownMap />
        <div class="credit">© OpenStreetMap contributors · Copernicus DEM</div>
    </div>
));

export const App = component((ctx) => {
    ctx.onUnmounted(listenForCreatorKey());
    return () => (
    <div class="app">
        {/* the first time: make a figure before the game starts (kuller/Creator.tsx) */}
        {hud.joined && creator.first ? <Creator /> : hud.joined ? (
            <>
                <Canvas shadows="pcf" dpr={DPR} camera={{ fov: 65, near: 0.1, far: 1200, position: [0, 160, 10] }}>
                    <Sky />
                    {/* paused: physics/loop.ts steps the world in a fixed order (docs/design/physics.md) */}
                    <Physics gravity={[0, -9.81, 0]} paused>
                        <PhysicsLoop />
                        <TileStreamer />
                        <TrainColliders />
                        <RemoteBodies />
                        <MoverBodies />
                        <CarColliders />
                        <Props />
                        <Player />
                    </Physics>
                    <RemotePlayers />
                    <Commuters />
                    <Trains />
                    <Planes />
                    <Halls />
                    <Buses />
                    <BusStops />
                    <Cars />
                    <PlatformSign />
                    <Deer />
                    <Boars />
                    <Rabbits />
                    <Birds />
                    <Voice />
                    <Stats />
                    {PROBE && <ProbeDraw />}
                </Canvas>
                {TOUCH && <TouchControls />}
                <Hud />
                {creator.open && <Creator />}
                {hud.replaced && <Replaced />}
            </>
        ) : <Join />}
    </div>
    );
});
