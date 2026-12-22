/** The game's files from the built page's `<meta name="elmhood-game">` (vite.config.ts `prefetchGame`):
 *  the site's own scripts, styles and WebAssembly only, at most `max` of them. */
export function gameFiles(content: string | null | undefined, max = 200): string[] {
    if (!content) return [];
    return content.split(/\s+/).filter((f) => /^\/[\w./-]+\.(?:js|css|wasm)$/.test(f) && !f.includes('..') && !f.startsWith('//')).slice(0, max);
}

/** How the page fetches `file` ahead without running it: `prefetch` where the browser has it, else (Safari, and every
 *  browser on an iPhone or iPad) `preload`. Either way the game's import() then uses what came. */
export const aheadLink = (file: string, prefetch: boolean): { rel: 'prefetch' } | { rel: 'preload'; as: 'script' | 'style' | 'fetch' } =>
    prefetch ? { rel: 'prefetch' } : { rel: 'preload', as: file.endsWith('.css') ? 'style' : file.endsWith('.wasm') ? 'fetch' : 'script' };

/** Fetch the game's files ahead? Not when the browser has been asked to save data. */
export const shouldPrefetch = (saveData: boolean | undefined) => !saveData;

/** The files in two turns: what the game's first picture needs, then the physics engine's binary, as large as the rest together. */
export const inTurn = (files: readonly string[]): [string[], string[]] => [files.filter((f) => !f.endsWith('.wasm')), files.filter((f) => f.endsWith('.wasm'))];
