// When a deploy has replaced the built files while a page is open, its lazy parts (hand-made
// buildings, tile.tsx, landmarks, games' chunks) no longer load. The rule for telling the player
// (pure, tested): a failed file makes us ask the site once a minute at most; only a site whose
// entry script is another one than ours is a new version. Anything else was the network.

/** At most one look at the site a minute. */
export const CHECK_EVERY_MS = 60_000;

/** The entry script of a built index.html (`/assets/index-<hash>.js`), or null. */
export function entryOf(html: string): string | null {
    const m = /<script[^>]*type="module"[^>]*src="([^"]*\/assets\/[^"]+\.js)"/.exec(html)
        ?? /<script[^>]*src="([^"]*\/assets\/[^"]+\.js)"[^>]*type="module"/.exec(html);
    return m ? m[1].replace(/^https?:\/\/[^/]+/, '') : null;
}

/** A file failed to load at `now`: look at the site? Never without an entry of our own (dev). */
export function shouldCheck(ours: string | null, now: number, lastCheck: number | null, shown: boolean): boolean {
    if (!ours || shown) return false;
    return lastCheck === null || now - lastCheck >= CHECK_EVERY_MS;
}

/** The site's index.html answered: is it another build than ours? */
export function isNewBuild(ours: string | null, html: string): boolean {
    const theirs = entryOf(html);
    return !!ours && !!theirs && theirs !== ours;
}

/** Does an error say a lazily loaded module couldn't be fetched (Chrome, Firefox, Safari)? */
export function isChunkError(e: unknown): boolean {
    const text = e instanceof Error ? `${e.name} ${e.message}` : String(e);
    return /dynamically imported module|Importing a module script failed|Unable to preload CSS|error loading dynamically imported|is not a valid JavaScript MIME type/i.test(text);
}
