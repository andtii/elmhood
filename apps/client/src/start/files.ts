/** The game's files from the built page's `<meta name="elmhood-game">` (vite.config.ts `prefetchGame`):
 *  the site's own script and style files only, at most `max` of them. */
export function gameFiles(content: string | null | undefined, max = 200): string[] {
    if (!content) return [];
    return content.split(/\s+/).filter((f) => /^\/[\w./-]+\.(?:js|css)$/.test(f) && !f.includes('..') && !f.startsWith('//')).slice(0, max);
}

/** Fetch the game's files ahead? Not when the browser has been asked to save data. */
export const shouldPrefetch = (saveData: boolean | undefined) => !saveData;
