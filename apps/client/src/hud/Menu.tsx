// The menu (zone D): everything that isn't on screen all the time. A card under the toolbar on a
// desktop, a sheet from the bottom on a phone. The keys (T, B, L, C, Y, K, E, F, V, P, H, F3) work
// without it; the menu shows them so people learn them.
import { told } from '../input/playing.ts';
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { hud, me, resetPosition } from '../state.ts';
import { rideView } from '../rideview/state.ts';
import { touch } from '../touch/input.ts';
import { openCreator } from '../kuller/creatorState.ts';
import { openSelfie } from '../selfie/state.ts';
import { toggleWheel } from '../emotes/state.ts';
import { chooseFullSound, voiceHud, toggleMic } from '../voice/mic.ts';
import { fullSound } from '../voice/fullSound.ts';
import { callsWhenRecording } from '../voice/audioSession.ts';
import { talk } from '../voice/talk.ts';
import { air, AIR_RADIO, airRadio } from '../planes/airRadio.ts';
import { busPlan, BUSES_OFF } from '../buses/store.ts';
import { isHide, play } from '../games/state.ts';
import { chat, openChat } from '../chat/store.ts';
import { ambience, AMBIENCE_OFF, setAmbience, setAmbienceVolume } from '../ambience/store.ts';
import { radio, stationById, RADIO_OFF } from '../radio/store.ts';
import { current as musicNow, music, MUSIC_OFF } from '../music/store.ts';
import { openMusic } from '../music/Music.tsx';
import { mapToggle } from '../map/store.ts';
import { gameNow } from '../games/gameScreen.ts';
import { call, leaveCall } from '../friends/calls.ts';
import { account, canSignIn, isAccount, loadAccount } from '../account/store.ts';
import { mayFly } from '../account/members.ts';
import { fotoUrl } from '../foto/key.ts';
import { Icon, type IconName } from './icons.tsx';
import { shareView } from '../share/view.ts';
import { onTrain } from '../trains/riding.ts';
import { ridden } from '../vehicles/rider.ts';
import { closePanel, isOpen, openPanel } from './panels.ts';
import { setCalm, toggleDebug, togglePerf, togglePhoto, view } from './view.ts';
import { openHub } from '../games/Hub.tsx';
import { waiting } from '../friends/store.ts';
import { unread } from '../friends/groups.ts';
import { flashlight, toggleFlashlight } from '../flashlight/state.ts';
import { CREDITS } from '../credits.ts';
import { PLANE_FEEDS } from '../../../../packages/protocol/src/planeFeeds.ts';


function Tile(p: { icon: IconName; label: string; k?: string; badge?: string; cls?: string; onClick: () => void }) {
    return (
        <button class={`menu-tile${p.cls ? ` ${p.cls}` : ''}${p.badge ? ' news' : ''}`} onClick={p.onClick}>
            {p.k && <Key k={p.k} />}
            <Icon name={p.icon} size={24} />
            <span>{p.label}</span>
            {p.badge && <small>{p.badge}</small>}
        </button>
    );
}

/** A phone or tablet: its voice processing makes the game's sound thin while the mic is on (fullSound.ts). */
const PHONE = callsWhenRecording(navigator.userAgent, navigator.maxTouchPoints ?? 0);

function Toggle(p: { icon: IconName; label: string; on: boolean; k?: string; onChange: () => void }) {
    return (
        <label class="menu-row">
            <Icon name={p.icon} />
            <span>{p.label}</span>
            {p.k && <Key k={p.k} />}
            <input type="checkbox" role="switch" checked={p.on} onChange={p.onChange} />
        </label>
    );
}

/** The town's sounds (ambience/): on or off, and how loud. */
function Sounds() {
    return (
        <div class="menu-row menu-sounds">
            <Icon name={ambience.on ? 'sound' : 'soundOff'} />
            <span>Ljud: staden och spelen</span>
            <Key k="0" />
            <input type="range" min="0" max="1" step="0.05" value={ambience.on ? ambience.volume : 0} aria-label="Omgivning: ljudstyrka"
                onInput={(e: Event) => setAmbienceVolume(Number((e.target as HTMLInputElement).value))} />
            <input type="checkbox" role="switch" aria-label="Omgivning" checked={ambience.on} onChange={() => setAmbience(!ambience.on)} />
        </div>
    );
}

/** What the games tile says: a game gathering players, or yours going on. */
function gamesBadge(): string {
    const mine = play.games.find((g) => g.players.includes(play.myId) && g.phase !== 'over');
    if (mine) return mine.phase === 'lobby' ? 'du väntar' : isHide(mine) ? 'du leker' : 'du spelar';
    const n = play.games.filter((g) => isHide(g) && g.phase === 'lobby').length;
    return n ? `${n} samlar` : '';
}

export const Menu = component(() => {
    const act = (fn: () => void) => () => { closePanel('menu'); fn(); };
    if (!account.info) void loadAccount();
    return () => {
        if (!isOpen('menu')) return null;
        return (
            <section class="panel hud-menu" aria-label="Meny" onPointerDown={(e: Event) => e.stopPropagation()}>
                <header class="menu-head">
                    <b>{hud.name}</b>
                    <span>{hud.connected ? `${hud.players} inne just nu` : 'frånkopplad'}</span>
                    <button class="x" aria-label="Stäng" onClick={() => closePanel('menu')}><Icon name="close" size={18} /></button>
                </header>
                <div class="menu-grid">
                    {gameNow() && <Tile icon="map" label="Karta" k="M" onClick={act(() => mapToggle.fn?.(true))} />}
                    <Tile icon="games" label="Spel" k="L" badge={gamesBadge()} onClick={() => openHub()} />
                    <Tile icon="train" label="Tåg" k="T" onClick={() => openPanel('trains')} />
                    {!BUSES_OFF && busPlan() && <Tile icon="bus" label="Buss" k="B" onClick={() => openPanel('buses')} />}
                    <Tile icon="friends" label="Vänner" badge={waiting() ? `${waiting()} vill` : unread() ? `${unread()} nya` : ''} onClick={() => openPanel('friends')} />
                    <Tile icon="chat" label="Chatt" k="C" badge={chat.mine ? `${chat.mine.members.length} med` : ''} onClick={openChat} />
                    <Tile icon="figure" label="Figur" k="K" onClick={act(openCreator)} />
                    <Tile icon="smile" label="Hälsa" k="E" onClick={act(() => toggleWheel(true))} />
                    {!RADIO_OFF && <Tile icon="radio" label="Radio" k="Y" badge={stationById(radio.station)?.name ?? ''} onClick={() => openPanel('radio')} />}
                    {!MUSIC_OFF && <Tile icon="music" label="Musik" k="I" badge={music.playing ? musicNow()?.title ?? '' : ''} onClick={openMusic} />}
                    <Tile icon="home" label="Till torget" onClick={act(resetPosition)} />
                </div>
                <div class="menu-rows">
                    {gameNow() && call.id >= 0 && <button class="menu-row" onClick={act(leaveCall)}><Icon name="mic" /><span>Lägg på samtalet</span></button>}
                    {(canSignIn() || isAccount()) && <button class="menu-row" onClick={() => openPanel('account')}><Icon name="figure" /><span>{isAccount() ? 'Konto' : 'Bli medlem eller logga in'}</span></button>}
                    {account.info?.role && <a class="menu-row" href="/admin/" target="_blank"><Icon name="figure" /><span>Ordning i stan: spelare och lappar</span></a>}
                    <button class="menu-row" onClick={() => openPanel('help')}><Icon name="help" /><span>{told({ keys: 'Hjälp och tangenter', touch: 'Hjälp: så spelar du', pad: 'Hjälp: handkontrollen' })}</span><Key k="H" /></button>
                    {!gameNow() && !ridden() && !onTrain() && <button class="menu-row" onClick={act(() => void shareView())}><Icon name="share" /><span>Dela vyn: en länk till precis det du ser</span></button>}
                    <button class="menu-row" onClick={act(openSelfie)}><Icon name="camera" /><span>Selfie med kompisarna</span></button>
                    <button class="menu-row" onClick={act(() => togglePhoto(true))}><Icon name="camera" /><span>Fotoläge: bara staden</span><Key k="P" /></button>
                    {account.info?.role === 'admin' && <button class="menu-row" onClick={act(() => { window.open(fotoUrl(me.position.x, me.position.z), '_blank'); })}><Icon name="camera" /><span>Fotografera här: bilder av det riktiga Älmhult</span></button>}
                    <Toggle icon="calm" label="Lugnt läge: göm knapparna när du går" on={view.calmOn} onChange={() => setCalm(!view.calmOn)} />
                    {mayFly() && <Toggle icon="fly" label="Flyg" k="F" on={hud.flying} onChange={() => { touch.flyPressed = true; }} />}
                    {rideView.can
                        ? <Toggle icon="eye" label="Se bussen eller tåget utifrån" k="V" on={rideView.on} onChange={() => { touch.viewPressed = true; }} />
                        : <Toggle icon="eye" label="Första person" k="V" on={hud.view === 'first'} onChange={() => { touch.viewPressed = true; }} />}
                    {flashlight.dark && <Toggle icon="torch" label="Ficklampa" k="Q" on={flashlight.on} onChange={toggleFlashlight} />}
                    {!AMBIENCE_OFF && <Sounds />}
                    {AIR_RADIO && <Toggle icon="radio" label="Lyssna på flygradion" on={air.state !== 'off'} onChange={() => airRadio.toggle()} />}
                    <Toggle icon="mic" label={`Mikrofon: ${{ near: 'de som står nära', game: 'de i spelet', call: 'de i samtalet' }[talk.to]} hör dig`} k="U" on={voiceHud.on} onChange={() => toggleMic()} />
                    {PHONE && <Toggle icon="sound" label="Fullt spelljud med mikrofonen (använd hörlurar)" on={fullSound.on} onChange={() => chooseFullSound(!fullSound.on)} />}
                    <Toggle icon="bug" label="Felsökning: ruta, läge, fps" k="F3" on={view.debug} onChange={toggleDebug} />
                    <Toggle icon="gauge" label="Prestanda: fps, hack, vad tiden går till" on={view.perf} onChange={togglePerf} />
                </div>
                <footer class="menu-foot">
                    <small>{CREDITS}</small>
                    <small>Väder: SMHI och MET Norway (<a href="https://creativecommons.org/licenses/by/4.0/deed.sv" target="_blank" rel="noopener">CC BY 4.0</a>), Trafikverket</small>
                    <small>Stjärnor: Yale Bright Star Catalogue. ISS och Starlink: <a href="https://celestrak.org/" target="_blank" rel="noopener">CelesTrak</a>, <a href="https://db.satnogs.org/" target="_blank" rel="noopener">SatNOGS</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.sv" target="_blank" rel="noopener">CC BY-SA 4.0</a>)</small>
                    <small>Flygplan: {PLANE_FEEDS.filter((f) => f.on).map((f) => <><a href={f.home} target="_blank" rel="noopener">{f.name}</a>{f.licence && <> (<a href={f.licence} target="_blank" rel="noopener">ODbL</a>)</>}, </>)}rutter: adsbdb</small>
                </footer>
            </section>
        );
    };
});
