import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const said: string[] = [], sent: unknown[] = [];
vi.mock('../net/net.ts', () => ({ sendMessage: (m: unknown) => { sent.push(m); } }));
vi.mock('../hud/say.ts', () => ({ say: (t: string) => { said.push(t); } }));
vi.mock('../games/state.ts', () => ({ play: { myId: 1 } }));
import { CALL_BACK_MS, call, callOnClose, callOnWelcome, inCall, leaveCall, onCallState } from './calls.ts';

const state = (id: number, away: number[] = []) => onCallState({ type: 'call', call: id, members: id < 0 ? [] : [1, 2], names: id < 0 ? [] : ['Ann', 'Bo'], ringing: [], away });

beforeEach(() => { vi.useFakeTimers(); state(7); });
afterEach(() => { leaveCall(); state(-1); vi.useRealTimers(); said.length = sent.length = 0; });

describe('a call and a connection that breaks', () => {
    test('one whose line is away is in the call and not talked with', () => {
        state(7, [2]);
        expect([call.id, inCall.size]).toEqual([7, 0]);
        state(7);
        expect([...inCall]).toEqual([2]);
        expect(said).toEqual([]);
    });
    test('they never came back: it broke', () => {
        state(7, [2]);
        state(-1);
        expect(said).toEqual(['Samtalet bröts']);
    });
    test('somebody hangs up: nothing broke', () => {
        state(-1);
        state(7, [2]);
        leaveCall();
        state(-1);
        expect(said).toEqual([]);
    });
    test('our own line: still a call, with nobody, until we have our place again', () => {
        callOnClose();
        expect([call.id, inCall.size]).toEqual([7, 0]);
        expect([call.members, call.names]).toEqual([[2], ['Bo']]);
        callOnWelcome();
        state(7);
        vi.advanceTimersByTime(CALL_BACK_MS * 2);
        expect([call.id, inCall.size]).toEqual([7, 1]);
        expect(said).toEqual([]);
    });
    test('the server started anew: said once', () => {
        callOnClose();
        callOnClose();
        vi.advanceTimersByTime(60_000);
        expect(said).toEqual([]);
        callOnWelcome();
        vi.advanceTimersByTime(CALL_BACK_MS * 2);
        expect(call.id).toBe(-1);
        expect(said).toEqual(['Samtalet bröts']);
    });
    test('hanging up while we wait ends it at once', () => {
        callOnClose();
        leaveCall();
        callOnWelcome();
        vi.advanceTimersByTime(CALL_BACK_MS * 2);
        expect(call.id).toBe(-1);
        expect(said).toEqual([]);
    });
});
