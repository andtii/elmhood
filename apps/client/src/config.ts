/**
 * Game server WebSocket: always the page's own origin. Production: elmhood.com routes /ws to the
 * game server. Dev: the Vite server proxies /ws and /trains to this checkout's `pnpm server`
 * (port in .worktree.json, see vite.config.ts), so every worktree talks to its own server.
 * Override with VITE_SERVER_URL.
 */
export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL
    ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

/** Tiles within this many metres of the player are loaded (scaled up with speed later, for cars). */
export const LOAD_RADIUS = 450;
/** Tiles farther than this are unloaded (hysteresis vs. LOAD_RADIUS). */
export const UNLOAD_RADIUS = 650;
/** Ground texture resolution per 250 m tile. */
export const GROUND_TEXTURE = 1024;
