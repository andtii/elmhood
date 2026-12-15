// A load test's groups where they run, and what they need to come in: tokens, and the place of the
// player they gather round. The socket and the clock are passed in.
import { encodeLook, lookFromSeed } from '../../protocol/src/look.ts';
import { signJoinToken } from '../../protocol/src/jointoken.ts';
import { PROTOCOL_VERSION, type RosterMsg } from '../../protocol/src/messages.ts';
import { Router } from '../../walk/src/net.ts';
import type { Part } from './figures.ts';
import { Group, type GroupIo, type Link } from './group.ts';
import type { Around, Ways } from './player.ts';
import { readTownFile, type TownFile } from './town.ts';

/** The join token of test player `i` of a run: signed for the test alone, with a look of its own.
 *  Good for five minutes, as a real one. */
export function testToken(key: string, run: string, i: number, nowMs: number): Promise<string> {
    const pid = `t_${run}${String(i).padStart(3, '0')}`;
    return signJoinToken({ v: 1, pid, kind: 'guest', name: `Test ${i + 1}`, look: encodeLook(lookFromSeed(pid)), exp: Math.floor(nowMs / 1000) + 300, test: true }, key);
}

/** Which of a run's players a group has. */
export type GroupSpec = { run: string; first: number; count: number; all: number; arrive: number; around: Around };

export type HostIo = { open: GroupIo['open']; key: string; now(): number; town(): Promise<TownFile> };

/** The group of one object, or none. */
export class GroupHost {
    private io: HostIo;
    private run = '';
    private group: Group | null = null;
    private ways: Ways | null = null;
    constructor(io: HostIo) { this.io = io; }

    async start(s: GroupSpec): Promise<void> {
        this.stop();
        const run = this.run = s.run, { io } = this;
        if (!this.ways) {
            const town = readTownFile(await io.town());
            this.ways = { town, walk: new Router(town.walk), ride: new Router(town.ride) };
        }
        // stopped while the town was fetched
        if (this.run !== run) return;
        this.group = new Group({ open: io.open, now: io.now, token: (i) => testToken(io.key, run, i, io.now()) }, this.ways, s.around, { seed: run, ...s });
        this.group.run();
    }

    /** Null: there is no such group here (the object has been made anew, or its group has stopped). */
    beat(run: string): Part | null {
        return this.group && this.run === run && !this.group.over ? this.group.beat() : null;
    }

    stop() {
        this.run = '';
        this.group?.stop();
        this.group = null;
    }
}

/** Where the player `pid` is now, by the map everybody has; null: not to be seen on it. Comes in as a
 *  test player for a moment. */
export async function placeOf(io: HostIo, run: string, pid: string, patience = 10_000): Promise<{ x: number; z: number } | null> {
    const token = await testToken(io.key, run, 0, io.now());
    let link: Link | null = null, timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await new Promise((done, fail) => {
            timer = setTimeout(() => done(null), patience);
            io.open({
                text: (t) => {
                    if (t.startsWith('{"type":"welcome"')) link?.send(JSON.stringify({ type: 'map', open: true }));
                    if (!t.startsWith('{"type":"roster"')) return;
                    const p = (JSON.parse(t) as RosterMsg).players.find((q) => q.pid === pid);
                    done(p ? { x: p.x, z: p.z } : null);
                },
                over: () => done(null),
            }).then((l) => { link = l; l.send(JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION, token })); }, fail);
        });
    } finally {
        if (timer !== undefined) clearTimeout(timer);
        (link as Link | null)?.close();
    }
}
