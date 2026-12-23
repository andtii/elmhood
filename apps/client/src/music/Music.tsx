// The music player's HUD: "Musik" in the menu, or I, opens its panel (zone D): playlists (all songs,
// the liked ones, each station's, moods, artists, albums), search, a list's songs, the song playing
// with its cover, controls and words, and the queue. A small player sits at the panel's foot while
// something is chosen. With the panel closed, a new song shows for a moment in zone B.
import { hands } from '../input/playing.ts';
import { component } from 'sigx';
import { coverSrc } from '@elmhood/protocol';
import { Icon } from '../hud/icons.tsx';
import { closePanel, gameKey, isOpen, openPanel, panels, togglePanel } from '../hud/panels.ts';
import { radio } from '../radio/store.ts';
import { clock, coverStyle, type Playlist, type Track } from './library.ts';
import { enqueue, playNext, upcoming } from './queue.ts';
import { MusicPlayer } from './player.ts';
import { MIcon } from './icons.tsx';
import {
    allLists, chooseShared, current, isLiked, listById, loadLibrary, lyricsOf, music, MUSIC_OFF, note, show, toggleLike, trackById,
} from './store.ts';
import { shareSong, songIn } from './share.ts';
import './music.css';

/** The one player: the probe reads it. */
export const musicPlayer = new MusicPlayer();
const BANNER_MS = 4500;

/** Opens the panel (the menu's tile). */
export function openMusic() { void loadLibrary(); togglePanel('music'); }

/** The page was opened with a link to a song: the player shows it, ready to play (a browser wants a tap
 *  before any sound). The link has done its work then: a reload doesn't open it again. */
async function openShared() {
    const { id, rest } = songIn(location.href);
    if (!id) return;
    history.replaceState(history.state, '', rest);
    const there = await chooseShared(id);
    if (!there && !music.failed) { show('home'); note('Den låten finns inte längre', 6000); }
    openPanel('music');
}

/** Plays the songs and listens for I. Mounted once, outside the canvas. */
export const Music = component((ctx) => {
    if (MUSIC_OFF) return () => null;
    musicPlayer.start();
    void openShared();
    const onKey = (e: KeyboardEvent) => { if (e.code === 'KeyI' && gameKey(e)) openMusic(); };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => { window.removeEventListener('keydown', onKey); musicPlayer.dispose(); });
    return () => null;
});

// ---------- covers ----------

/** A song's cover: its picture, or one drawn from its id and colour. */
export function Cover(p: { t: Track | null; size: number; cls?: string }) {
    const t = p.t, style = { width: `${p.size}px`, height: `${p.size}px` };
    if (!t) return <span class={`mu-cover ${p.cls ?? ''}`} style={{ ...style, background: '#F6EFE41a' }} />;
    if (t.cover) return <img class={`mu-cover ${p.cls ?? ''}`} style={style} src={coverSrc(t.cover)} alt="" loading="lazy" decoding="async" />;
    return (
        <span class={`mu-cover mu-gen ${p.cls ?? ''}`} style={{ ...style, background: coverStyle(t.id, t.color) }} aria-hidden="true">
            {p.size >= 96 && <b style={{ fontSize: `${Math.round(p.size / 9)}px` }}>{t.title}</b>}
        </span>
    );
}

/** A list's cover: four of its songs' pictures (as Spotify does) when it has them, else one drawn for the list. */
function ListCover(p: { l: Playlist; size: number }) {
    const style = { width: `${p.size}px`, height: `${p.size}px` };
    const pics = p.l.tracks.filter((t) => t.cover);
    if (p.l.kind !== 'artist' && pics.length >= 4) {
        return <span class="mu-cover mu-mosaic" style={style}>{pics.slice(0, 4).map((t) => <img src={coverSrc(t.cover!)} alt="" loading="lazy" decoding="async" />)}</span>;
    }
    if (pics.length && p.l.kind !== 'all') return <img class={`mu-cover${p.l.kind === 'artist' ? ' round' : ''}`} style={style} src={coverSrc(pics[0].cover!)} alt="" loading="lazy" />;
    return (
        <span class={`mu-cover mu-gen${p.l.kind === 'artist' ? ' round' : ''}`} style={{ ...style, background: coverStyle(p.l.id, p.l.color) }} aria-hidden="true">
            {p.l.kind === 'liked' ? <MIcon name="heart" size={Math.round(p.size / 2.6)} /> : p.size >= 90 && <b style={{ fontSize: `${Math.round(p.size / 7)}px` }}>{p.l.name}</b>}
        </span>
    );
}

// ---------- rows ----------

/** The bars that dance beside the song playing. */
const Bars = () => <span class={`mu-bars${music.playing ? ' on' : ''}`} aria-hidden="true"><i /><i /><i /></span>;

function TrackRow(p: { t: Track; list: Playlist; n: number }) {
    const t = p.t, on = music.queue.current === t.id, liked = isLiked(t.id);
    const play = () => {
        if (on) musicPlayer.toggle();
        else musicPlayer.playList(p.list.id, p.list.tracks.map((x) => x.id), t.id);
    };
    return (
        <div class={`mu-row${on ? ' on' : ''}`} style={{ '--mc': t.color }}>
            <button class="mu-row-main" onClick={play} aria-label={`Spela ${t.title} med ${t.artist}`}>
                <span class="mu-n">{on ? <Bars /> : p.n}</span>
                <Cover t={t} size={40} />
                <span class="mu-names"><b>{t.title}</b><span>{t.artist}{t.tags?.includes('instrumental') ? ' · instrumental' : ''}</span></span>
            </button>
            <span class="mu-dur">{clock(t.dur)}</span>
            <button class={`mu-icon${liked ? ' liked' : ''}`} aria-label={liked ? 'Ta bort ur Gillade låtar' : 'Spara i Gillade låtar'} aria-pressed={liked} onClick={() => toggleLike(t.id)}>
                <MIcon name={liked ? 'heart' : 'heartLine'} size={18} />
            </button>
            <button class="mu-icon" aria-label="Lägg i kön" title="Lägg i kön" onClick={() => { music.queue = enqueue(music.queue, t.id); note(`${t.title} ligger i kön`); }}>
                <MIcon name="plus" size={18} />
            </button>
        </div>
    );
}

function Tracks(p: { list: Playlist }) {
    return <div class="mu-tracks">{p.list.tracks.map((t, i) => <TrackRow t={t} list={p.list} n={i + 1} />)}</div>;
}

// ---------- pages ----------

function Home() {
    const lists = allLists();
    if (music.query.trim()) {
        const res = listById('search')!;
        return (
            <div class="mu-page">
                {res.tracks.length ? <Tracks list={res} /> : <p class="muted">Ingen låt heter så.</p>}
            </div>
        );
    }
    const big = lists.filter((l) => l.kind === 'all' || l.kind === 'liked' || l.kind === 'station' || l.kind === 'album');
    const moods = lists.filter((l) => l.kind === 'mood');
    const artists = lists.filter((l) => l.kind === 'artist');
    const card = (l: Playlist) => (
        <button class="mu-card" style={{ '--mc': l.color }} onClick={() => show('list', l.id)}>
            <ListCover l={l} size={56} />
            <span class="mu-names"><b>{l.name}</b><span>{l.sub}</span></span>
        </button>
    );
    return (
        <div class="mu-page">
            <h3>Spellistor</h3>
            <div class="mu-grid">{big.map(card)}</div>
            {moods.length > 0 && <><h3>Stämningar</h3><div class="mu-chips">{moods.map((l) => (
                <button class="mu-chip" style={{ '--mc': l.color }} onClick={() => show('list', l.id)}>{l.name}<small>{l.tracks.length}</small></button>
            ))}</div></>}
            {artists.length > 0 && <><h3>Artister</h3><div class="mu-artists">{artists.map((l) => (
                <button class="mu-artist" onClick={() => show('list', l.id)}><ListCover l={l} size={64} /><span>{l.name}</span></button>
            ))}</div></>}
            <p class="muted mu-more">Fler låtar och omslag kommer. Samma låtar spelas på radion (Y).</p>
        </div>
    );
}

function ListPage() {
    const l = listById(music.listId);
    if (!l) return <div class="mu-page"><p class="muted">Listan finns inte längre.</p></div>;
    const playingThis = music.queue.list === l.id && music.playing;
    const ids = l.tracks.map((t) => t.id);
    return (
        <div class="mu-page">
            <div class="mu-hero" style={{ '--mc': l.color }}>
                <ListCover l={l} size={112} />
                <div class="mu-hero-text">
                    <small>{{ all: 'Spellista', liked: 'Spellista', station: 'Radiokanal', mood: 'Stämning', artist: 'Artist', album: 'Album', search: 'Sökning' }[l.kind]}</small>
                    <b>{l.name}</b>
                    <span>{l.sub}</span>
                </div>
            </div>
            <div class="mu-actions">
                <button class="mu-play" disabled={!ids.length} aria-label={playingThis ? 'Pausa' : 'Spela'} onClick={() => (music.queue.list === l.id && music.queue.current ? musicPlayer.toggle() : musicPlayer.playList(l.id, ids, null))}>
                    <MIcon name={playingThis ? 'pause' : 'play'} size={26} />
                </button>
                <button class={`mu-icon big${music.queue.shuffle ? ' lit' : ''}`} aria-label="Blanda" aria-pressed={music.queue.shuffle} onClick={() => musicPlayer.shuffle()}><MIcon name="shuffle" size={22} /></button>
            </div>
            {l.tracks.length ? <Tracks list={l} /> : <p class="muted">Inga låtar här än.</p>}
        </div>
    );
}

function Controls(p: { big?: boolean }) {
    const q = music.queue;
    return (
        <div class={`mu-controls${p.big ? ' big' : ''}`}>
            <button class={`mu-icon${q.shuffle ? ' lit' : ''}`} aria-label="Blanda" aria-pressed={q.shuffle} onClick={() => musicPlayer.shuffle()}><MIcon name="shuffle" /></button>
            <button class="mu-icon" aria-label="Föregående" onClick={() => musicPlayer.prev()}><MIcon name="prev" size={26} /></button>
            <button class={`mu-play${music.loading && music.playing ? ' wait' : ''}`} aria-label={music.playing ? 'Pausa' : 'Spela'} onClick={() => musicPlayer.toggle()}>
                <MIcon name={music.playing ? 'pause' : 'play'} size={28} />
            </button>
            <button class="mu-icon" aria-label="Nästa" onClick={() => musicPlayer.next()}><MIcon name="next" size={26} /></button>
            <button class={`mu-icon${q.repeat !== 'off' ? ' lit' : ''}`} aria-label={q.repeat === 'one' ? 'Upprepar låten' : q.repeat === 'all' ? 'Upprepar listan' : 'Upprepa'} onClick={() => musicPlayer.repeat()}>
                <MIcon name="repeat" />{q.repeat === 'one' && <sup>1</sup>}
            </button>
        </div>
    );
}

function Seek() {
    const dur = music.dur || current()?.dur || 0, pos = Math.min(music.pos, dur);
    return (
        <div class="mu-seek" style={{ '--p': String(dur ? pos / dur : 0) }}>
            <input type="range" min="0" max={String(Math.max(1, dur))} step="0.5" value={pos} aria-label="Hoppa i låten"
                onInput={(e: Event) => musicPlayer.seek(Number((e.target as HTMLInputElement).value))} />
            <div class="mu-times"><span>{clock(pos)}</span><span>{clock(dur)}</span></div>
        </div>
    );
}

function NowPage() {
    const t = current();
    if (!t) return <div class="mu-page"><p class="muted">Välj en låt att spela.</p></div>;
    void music.words;
    const words = lyricsOf(t), liked = isLiked(t.id);
    const from = listById(music.queue.list);
    return (
        <div class="mu-page mu-now" style={{ '--mc': t.color }}>
            {from && <button class="mu-from" onClick={() => show('list', from.id)}>Spelas från <b>{from.name}</b></button>}
            <Cover t={t} size={232} cls="mu-big" />
            <div class="mu-title">
                <span class="mu-names"><b>{t.title}</b><button class="mu-link" onClick={() => show('list', `artist:${t.artist}`)}>{t.artist}</button></span>
                <button class={`mu-icon big${liked ? ' liked' : ''}`} aria-label={liked ? 'Ta bort ur Gillade låtar' : 'Spara i Gillade låtar'} aria-pressed={liked} onClick={() => toggleLike(t.id)}>
                    <MIcon name={liked ? 'heart' : 'heartLine'} size={24} />
                </button>
                <button class="mu-icon big" aria-label="Dela låten" title="Dela låten" onClick={() => { void shareSong(t).then((said) => { if (said) note(said); }); }}><MIcon name="share" size={24} /></button>
            </div>
            <Seek />
            <Controls big />
            <div class="mu-under">
                {musicPlayer.volumeWorks && (
                    <label class="mu-vol"><MIcon name="volume" size={18} /><input type="range" min="0" max="1" step="0.05" value={music.volume} aria-label="Volym"
                        onInput={(e: Event) => musicPlayer.setVolume(Number((e.target as HTMLInputElement).value))} /></label>
                )}
                <button class="mu-icon" aria-label="Kön" title="Kön" onClick={() => show('queue')}><MIcon name="queue" /></button>
            </div>
            <section class="mu-words">
                <h4>Text</h4>
                {words === undefined ? <p class="muted">Hämtar texten…</p>
                    : words === null ? <p class="muted">{t.tags?.includes('instrumental') ? 'Instrumental: inga ord att sjunga med i.' : 'Ingen text till den här låten.'}</p>
                    : words.split(/\n{2,}/).map((verse) => <p>{verse.split('\n').map((line, i) => (i ? [<br />, line] : line))}</p>)}
            </section>
        </div>
    );
}

function QueuePage() {
    const t = current(), q = music.queue, up = upcoming(q, 30);
    const from = listById(q.list);
    return (
        <div class="mu-page">
            <h3>Spelas nu</h3>
            {t ? <div class="mu-row on" style={{ '--mc': t.color }}><span class="mu-row-main static"><span class="mu-n"><Bars /></span><Cover t={t} size={40} /><span class="mu-names"><b>{t.title}</b><span>{t.artist}</span></span></span></div>
                : <p class="muted">Inget.</p>}
            {up.queued.length > 0 && <><h3>Nästa i kön</h3><div class="mu-tracks">{up.queued.map((id, i) => {
                const x = trackById(id);
                return x && (
                    <div class="mu-row" style={{ '--mc': x.color }}>
                        <button class="mu-row-main" onClick={() => musicPlayer.jumpQueued(i)}><Cover t={x} size={40} /><span class="mu-names"><b>{x.title}</b><span>{x.artist}</span></span></button>
                        <button class="mu-icon" aria-label="Ta bort ur kön" onClick={() => { music.queue = { ...music.queue, upNext: music.queue.upNext.filter((_, j) => j !== i) }; }}><MIcon name="close" size={16} /></button>
                    </div>
                );
            })}</div></>}
            {up.list.length > 0 && <><h3>Nästa från {from?.name ?? 'listan'}</h3><div class="mu-tracks">{up.list.map((id, i) => {
                const x = trackById(id);
                return x && (
                    <div class="mu-row" style={{ '--mc': x.color }}>
                        <button class="mu-row-main" onClick={() => musicPlayer.jump((q.at + 1 + i) % q.order.length)}><Cover t={x} size={40} /><span class="mu-names"><b>{x.title}</b><span>{x.artist}</span></span></button>
                        <button class="mu-icon" aria-label="Spela härnäst" title="Spela härnäst" onClick={() => { music.queue = playNext(music.queue, x.id); note(`${x.title} spelas härnäst`); }}><MIcon name="plus" size={16} /></button>
                    </div>
                );
            })}</div></>}
            {!up.queued.length && !up.list.length && <p class="muted">Inget mer i kön. Lägg till låtar med <b>+</b>.</p>}
        </div>
    );
}

/** The small player at the panel's foot. */
function MiniBar() {
    const t = current();
    if (!t) return null;
    const dur = music.dur || t.dur;
    return (
        <div class="mu-mini" style={{ '--mc': t.color, '--p': String(dur ? Math.min(1, music.pos / dur) : 0) }}>
            <button class="mu-mini-main" onClick={() => show('now')} aria-label="Visa låten som spelas">
                <Cover t={t} size={42} />
                <span class="mu-names"><b>{t.title}</b><span>{t.artist}</span></span>
            </button>
            <button class={`mu-icon${isLiked(t.id) ? ' liked' : ''}`} aria-label="Gilla" aria-pressed={isLiked(t.id)} onClick={() => toggleLike(t.id)}><MIcon name={isLiked(t.id) ? 'heart' : 'heartLine'} size={18} /></button>
            <button class="mu-icon" aria-label={music.playing ? 'Pausa' : 'Spela'} onClick={() => musicPlayer.toggle()}><MIcon name={music.playing ? 'pause' : 'play'} size={24} /></button>
            <button class="mu-icon" aria-label="Nästa" onClick={() => musicPlayer.next()}><MIcon name="next" size={22} /></button>
            <i class="mu-mini-bar" />
        </div>
    );
}

/** Zone D: the player. */
export const MusicPanel = component((ctx) => {
    // the short note under the controls goes away by itself, playing or not
    const ui = ctx.signal({ now: 0 });
    const timer = window.setInterval(() => { if (music.noteUntil && Date.now() > music.noteUntil) { music.noteUntil = 0; ui.now = Date.now(); } }, 400);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.now;
        if (MUSIC_OFF || !isOpen('music')) return null;
        if (!music.tracks.length && !music.failed) void loadLibrary();
        const v = music.view, t = current();
        const title = v === 'now' ? 'Spelas nu' : v === 'queue' ? 'Kö' : 'Musik';
        return (
            <section class="panel hud-menu music-panel" aria-label="Musik" onPointerDown={(e: Event) => e.stopPropagation()}
                onKeyDown={(e: KeyboardEvent) => { if (e.code === 'Escape') { (e.target as HTMLElement).blur?.(); closePanel('music'); } }}>
                <header class="menu-head">
                    {v !== 'home' && <button class="mu-icon" aria-label="Tillbaka" onClick={() => show(v === 'queue' ? 'now' : 'home')}><MIcon name={v === 'now' ? 'down' : 'back'} size={22} /></button>}
                    <b>{title}</b>
                    {v === 'home' && <span>{music.tracks.length ? `${music.tracks.length} låtar` : ''}</span>}
                    <button class="x" aria-label="Stäng" onClick={() => closePanel('music')}><Icon name="close" size={18} /></button>
                </header>
                {v === 'home' && (
                    <label class="mu-search">
                        <Icon name="search" size={18} />
                        <input type="search" placeholder="Sök låt, artist, kanal…" aria-label="Sök musik" value={music.query} autoComplete="off" enterKeyHint="search"
                            onInput={(e: Event) => { music.query = (e.target as HTMLInputElement).value; }} />
                    </label>
                )}
                {!music.tracks.length ? <p class="muted">{music.failed ? 'Musiken svarar inte just nu.' : radio.manifest ? 'Inga låtar än.' : 'Hämtar låtarna…'}</p>
                    : v === 'list' ? <ListPage /> : v === 'now' ? <NowPage /> : v === 'queue' ? <QueuePage /> : <Home />}
                {Date.now() < music.noteUntil && <div class="mu-note" role="status">{music.note}</div>}
                {t && v !== 'now' && <MiniBar />}
                {hands() === 'keys' && v === 'home' && <small class="muted mu-keys"><kbd>I</kbd> öppnar och stänger musiken</small>}
            </section>
        );
    };
});

/** Zone B: a new song, for a moment, while the panel is closed. */
export const MusicNow = component((ctx) => {
    const ui = ctx.signal({ seen: music.banner, until: 0, now: 0 });
    const timer = window.setInterval(() => { if (ui.until) ui.now = Date.now(); }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => {
        void ui.now;
        if (MUSIC_OFF) return null;
        if (music.banner !== ui.seen) { ui.seen = music.banner; ui.until = Date.now() + BANNER_MS; }
        const t = current();
        if (!t || !music.playing || panels.open === 'music' || Date.now() > ui.until) { if (ui.until && Date.now() > ui.until) ui.until = 0; return null; }
        return (
            <button class="mu-banner" style={{ '--mc': t.color }} role="status" onClick={() => { show('now'); openMusic(); }}>
                <Cover t={t} size={28} />
                <span class="radio-what"><b>{t.title}</b> · {t.artist}</span>
            </button>
        );
    };
});
