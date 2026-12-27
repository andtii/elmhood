import { expect, it } from 'vitest';
import type { AccountInfo } from '@elmhood/protocol';
import { canFly, heldBack, isAdmin, PERKS, WHY } from './members.ts';

const info = (kind: AccountInfo['kind'], members?: boolean): AccountInfo => ({
    kind, role: '', name: 'Ann', methods: [], can: { email: true, google: false, passkey: true, members },
});

it('holds back only a guest, and only where members-only holds', () => {
    expect(heldBack(info('guest', true))).toBe(true);
    expect(heldBack(info('none', true))).toBe(true);
    expect(heldBack(info('account', true))).toBe(false);
    expect(heldBack(info('guest', false))).toBe(false);
    expect(heldBack(info('guest'))).toBe(false);
    // no accounts here at all (a dev server without JOIN_KEY)
    expect(heldBack(null)).toBe(false);
});

it('lets only an admin fly, wherever there are accounts', () => {
    expect(canFly({ ...info('account', true), role: 'admin' })).toBe(true);
    expect(canFly({ ...info('account', true), role: 'moderator' })).toBe(false);
    expect(canFly(info('account', true))).toBe(false);
    expect(canFly(info('guest', false))).toBe(false);
    // no accounts here at all: as before
    expect(canFly(null)).toBe(true);
});

it('takes nobody for an admin who is not known to be one', () => {
    expect(isAdmin({ ...info('account', true), role: 'admin' })).toBe(true);
    expect(isAdmin({ ...info('account', true), role: 'moderator' })).toBe(false);
    expect(isAdmin(info('guest', false))).toBe(false);
    expect(isAdmin(null)).toBe(false);
});

it('has a heading for every reason, and perks that name what is held back', () => {
    for (const h of Object.values(WHY)) expect(h).toMatch(/för medlemmar$/);
    const all = PERKS.map((p) => `${p.what} ${p.more}`).join(' ').toLowerCase();
    for (const word of ['chatt', 'röst', 'topplist', 'vänner', 'figur', 'prickar']) expect(all).toContain(word);
});
