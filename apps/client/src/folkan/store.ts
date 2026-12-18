// Folkets Hus' programme in the client: asked of our own server (GET /folkan, answered by the
// Worker's Durable Object on elmhood.com and a Vite middleware in dev), which reads the house's site
// at most once a week for everyone. Asked only while a poster wall is mounted (its tile is loaded)
// and the page is visible: every few hours, a minute after no answer, and every 20 s while the server
// says it is still fetching the posters' pictures (one per request). The pictures come from our server
// too (`/folkan?img=<id>`), never from the house's site.
import { FOLKAN_PATH, type FolkanShow } from '@elmhood/protocol';
import { poll, type Poller } from '../net/poll.ts';

/** The server's cache holds the week; this only notices a new read. */
const POLL_MS = 3 * 3600000;
const RETRY_MS = 60000;
const MORE_MS = 20000;

export const folkanData = {
    shows: [] as FolkanShow[],
    /** 'live', 'loading', 'down', 'offline' (our server didn't answer), 'none' before the first answer */
    source: 'none',
    version: 0,
};

const listeners = new Set<() => void>();
let poller: Poller | null = null;

async function ask(): Promise<number | void> {
    let retry: number | undefined;
    try {
        const r = await fetch(FOLKAN_PATH, { cache: 'no-store' });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const b = await r.json();
        folkanData.shows = Array.isArray(b.shows) ? b.shows.filter((s: FolkanShow) => s && typeof s.title === 'string' && typeof s.at === 'number' && (s.kind === 'film' || s.kind === 'scen')).map((s: FolkanShow) => (typeof s.image === 'string' && s.image.startsWith(`${FOLKAN_PATH}?img=`) ? s : { ...s, image: undefined })) : [];
        folkanData.source = typeof b.source === 'string' ? b.source : 'none';
        if (folkanData.source !== 'live') retry = RETRY_MS;
        else if (b.more === true) retry = MORE_MS;
    } catch {
        // a programme we have stays until our server answers again
        if (folkanData.source !== 'live') { folkanData.shows = []; folkanData.source = 'offline'; }
        retry = RETRY_MS;
    }
    folkanData.version++;
    for (const f of listeners) f();
    return retry;
}

/** Call `changed` after every answer while mounted; returns a function that stops it. */
export function watchFolkan(changed: () => void): () => void {
    listeners.add(changed);
    poller ??= poll(ask, POLL_MS);
    return () => {
        listeners.delete(changed);
        if (!listeners.size) { poller?.stop(); poller = null; }
    };
}

const pictures = new Map<string, HTMLImageElement | null>();

/** A show's picture once it has loaded (from our own server, so the canvas may read it); `loaded` is
 *  called when one that was asked for comes. Null while loading or when it failed. */
export function folkanPicture(show: FolkanShow, loaded: () => void): HTMLImageElement | null {
    const url = show.image;
    if (!url) return null;
    const had = pictures.get(url);
    if (had !== undefined) return had?.complete && had.naturalWidth ? had : null;
    const img = new Image();
    img.decoding = 'async';
    pictures.set(url, img);
    img.onload = () => loaded();
    img.onerror = () => { pictures.set(url, null); };
    img.src = url;
    return null;
}
