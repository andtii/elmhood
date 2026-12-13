/**
 * Game server WebSocket: always the page's own origin. Production: elmhood.com routes /ws to the
 * game server. Dev: the Vite server proxies /ws and /trains to this checkout's `pnpm server`
 * (port in .worktree.json, see vite.config.ts), so every worktree talks to its own server.
 * Override with VITE_SERVER_URL.
 */
export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL
    ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

import { PHONE, TOUCH } from './device.ts';

// Phones and iPads get a nearer horizon and smaller textures: iOS Safari kills a tab that
// uses too much GPU memory, and touch GPUs fill fewer pixels.

/** Tiles within this many metres of the player are loaded (scaled up with speed later, for cars). */
export const LOAD_RADIUS = PHONE ? 300 : TOUCH ? 360 : 450;
/** Tiles farther than this are unloaded (hysteresis vs. LOAD_RADIUS). */
export const UNLOAD_RADIUS = PHONE ? 450 : TOUCH ? 520 : 650;
/** At most this many full tiles loaded and coming at once (world/stream/plan.ts): memory stays
 *  bounded however fast one travels. */
export const TILE_CAP = PHONE ? 16 : TOUCH ? 20 : 32;
/** How far the camera sees (m): the far layer (world/mid/) fills it, the haze closes it on a clear day. */
export const VIEW = PHONE ? 2000 : TOUCH ? 2500 : 4000;
/** Ground texture resolution per 250 m tile. */
export const GROUND_TEXTURE = TOUCH ? 512 : 1024;
/** Sun shadow map resolution. */
export const SHADOW_MAP = TOUCH ? 1024 : 2048;

/**
 * Voice chat (src/voice/): every tunable number in one place. Distances in metres between the
 * listener (your head) and a speaker's head.
 */
export const VOICE = {
    /** Open a call to players within this distance... */
    connectRadius: 60,
    /** ...and hang up only beyond this one (hysteresis: no flapping at the edge). */
    dropRadius: 80,
    /** At most this many calls (the nearest players); the mesh never grows with the town. */
    maxPeers: 8,
    /** A new player must be this much nearer than a current peer to take its slot at the cap. */
    swapMargin: 5,
    /** After a call is declined or fails, call that player again after retryMin ms, doubling up to retryMax while it keeps failing. */
    retryMin: 3000,
    retryMax: 60000,
    /** Hang up a call that has not connected after this long (ms): an offer nobody answers (an old
     *  client without voice) or a network path that never forms. */
    callTimeout: 20000,
    /** How often the peer set is re-evaluated (ms). */
    selectEvery: 500,
    /** Loudness: full volume within `full` m... */
    full: 2,
    /** ...then falling off like full / (full + rolloff·(d − full)): 15 m ≈ −12.6 dB, 30 m ≈ −18 dB... */
    rolloff: 0.5,
    /** ...and faded smoothly to silence between `fadeFrom` and `silent` m. */
    fadeFrom: 30,
    silent: 45,
    /** Speaking indicator: RMS level (0..1) above which a voice counts as speaking, and how long it lingers (ms). */
    speakLevel: 0.02,
    speakHold: 350,
    /** The mic on / off (KeyboardEvent.code); the voice chip's button, the mic button on touch. M is the map. */
    micKey: 'KeyU',
} as const;
