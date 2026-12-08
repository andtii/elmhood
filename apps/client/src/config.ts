/**
 * Game server WebSocket. Override with VITE_SERVER_URL. Dev (vite on :5180): the local server on
 * :8080. Production builds: the same origin (elmhood.com routes /ws to the game server).
 */
export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL
    ?? (import.meta.env.DEV
        ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:8080/ws`
        : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);

/** Tiles within this many metres of the player are loaded (scaled up with speed later, for cars). */
export const LOAD_RADIUS = 450;
/** Tiles farther than this are unloaded (hysteresis vs. LOAD_RADIUS). */
export const UNLOAD_RADIUS = 650;
/** Ground texture resolution per 250 m tile. */
export const GROUND_TEXTURE = 1024;
