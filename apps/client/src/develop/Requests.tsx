// Nya önskemål: notes from the game's notice boards waiting in Dev for an admin (packages/protocol/src/
// noteRequests.ts). Godkänn makes the note a GitHub issue (only then can anyone start on it), Avslå
// takes it off this list; the note stays on its board either way. Shown above the board on Tavlan.
import type { DevelopView, NoteRequest } from '@elmhood/protocol';

/** The boards by the names players know (notes.ts keeps Idéväggen's old id). */
const BOARD: Record<string, string> = { vanthallen: 'Idéväggen' };

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** What the board needs: whether it can write, whether it is busy, and how to decide. */
export type RequestsIo = { busy: boolean; decide: (r: NoteRequest, approve: boolean) => void };

export function requestList(v: DevelopView, io: RequestsIo) {
    const list = v.requests;
    if (!list) return null;
    return (
        <section class="ad-part dv-requests" aria-label="Nya önskemål">
            <h2>Nya önskemål från anslagstavlan <span class="ad-tag yellow">{list.length}</span></h2>
            {!list.length
                ? <p class="ad-none">Inga lappar väntar. En ny lapp på en anslagstavla i spelet hamnar här, och blir ett issue först när någon godkänner den.</p>
                : <ul class="ad-grid three">{list.map((r) => (
                    <li key={r.id}>
                        <article class="ad-card dv-request">
                            <p class="dv-reqtext">{r.text}</p>
                            <p class="dv-meta"><span>{r.author}, {BOARD[r.board] ?? r.board}</span><time>{day.format(r.at)}</time></p>
                            <div class="ad-row">
                                <button class="ad-btn main" disabled={io.busy || v.readOnly} onClick={() => io.decide(r, true)}>Godkänn</button>
                                <button class="ad-btn" disabled={io.busy || v.readOnly} onClick={() => io.decide(r, false)}>Avslå</button>
                            </div>
                        </article>
                    </li>
                ))}</ul>}
        </section>
    );
}
