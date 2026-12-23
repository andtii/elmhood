// Folkets Hus' programme in the client: asked of our own server (GET /folkan, answered by the
// Worker's Durable Object on elmhood.com and a Vite middleware in dev), which reads the house's site
// at most once a week for everyone. Asked only while a poster wall is mounted (its tile is loaded)
// and the page is visible: every few hours, a minute after no answer, and every 20 s while the server
// says it is still fetching the posters' pictures (one per request). The pictures come from our server
// too (`/folkan?img=<id>`), never from the house's site.
import { FOLKAN_PATH, type FolkanShow } from '@elmhood/protocol';
import { poll, type Poller } from '../net/poll.ts';
import { Pictures } from '../world/pictures.ts';

/** The server's cache holds the week; this only notices a new read. */
const POLL_MS = 3 * 3600000;
const RETRY_MS = 60000;
const MORE_MS = 20000;

export const folkanData = {
    shows: [] as FolkanShow[],
    /** 'live', 'loading', 'down', 'offline' (our server didn't answer), 'none' before the first answer */
    source: 'none',
    /** another one when there is something else to show: a programme, or its pictures */
    version: 0,
};

const listeners = new Set<() => void>();
let poller: Poller | null = null;

const told = () => { folkanData.version++; for (const f of listeners) f(); };

async function ask(): Promise<number | void> {
    let retry: number | undefined;
    const was = JSON.stringify([folkanData.source, folkanData.shows]);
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
    // (the same answer again, every 20 s while the server fetches, is nothing to paint the wall anew for)
    if (JSON.stringify([folkanData.source, folkanData.shows]) !== was) told();
    return retry;
}

/** Call `changed` when there is something else to show, while mounted; returns a function that stops it. */
export function watchFolkan(changed: () => void): () => void {
    listeners.add(changed);
    poller ??= poll(ask, POLL_MS);
    return () => {
        listeners.delete(changed);
        if (!listeners.size) { poller?.stop(); poller = null; }
    };
}

const pictures = new Pictures(() => told());

/** Pictures asked for are still on their way. */
export const folkanWaits = (): boolean => pictures.waiting;

/** A show's picture once it has come (from our own server, so the canvas may read it), else null; those who watch are told
 *  when the ones asked for have. */
export const folkanPicture = (show: FolkanShow): HTMLImageElement | null => (show.image ? pictures.get(show.image) : null);
