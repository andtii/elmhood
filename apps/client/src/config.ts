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
/** Ground texture resolution per 250 m tile. */
export const GROUND_TEXTURE = TOUCH ? 512 : 1024;
/** Sun shadow map resolution. */
export const SHADOW_MAP = TOUCH ? 1024 : 2048;
