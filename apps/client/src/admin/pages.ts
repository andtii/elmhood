// The admin page's pages: what they are called, the address of each (#lappar), who has them and where
// they stand in the menu (pure, tested in pages.test.ts). A new page: a line in PAGES, its place in
// SECTIONS, and what it shows in Admin.tsx.
import type { IconName } from './icons.tsx';

export type Page = 'home' | 'online' | 'search' | 'banned' | 'reports' | 'notes' | 'tags' | 'server' | 'load' | 'dev' | 'epics' | 'pulls' | 'halsning' | 'plays' | 'staff' | 'log';
/** `admin`: only admins have it */
export const PAGES: Record<Page, { title: string; hash: string; admin?: true }> = {
    home: { title: 'Översikt', hash: '#oversikt' },
    online: { title: 'I stan nu', hash: '#spelare' },
    search: { title: 'Sök', hash: '#sok' },
    banned: { title: 'Avstängda', hash: '#avstangda' },
    reports: { title: 'Anmälningar', hash: '#anmalningar' },
    notes: { title: 'Lappar', hash: '#lappar' },
    tags: { title: 'Taggar', hash: '#taggar' },
    server: { title: 'Läget nu', hash: '#servern' },
    load: { title: 'Belastningstest', hash: '#belastningstest', admin: true },
    // #dev and #dev/12 are in mails already sent: they stay
    dev: { title: 'Tavlan', hash: '#dev', admin: true },
    epics: { title: 'Epics', hash: '#epics', admin: true },
    pulls: { title: 'Pull requests', hash: '#pull-requests', admin: true },
    halsning: { title: 'Hälsningstavlan', hash: '#halsning', admin: true },
    plays: { title: 'Lyssningar', hash: '#lyssningar' },
    staff: { title: 'Personal', hash: '#personal', admin: true },
    log: { title: 'Logg', hash: '#logg', admin: true },
};

export type Section = { id: string; title: string; icon: IconName; pages: Page[] };
const SECTIONS: Section[] = [
    { id: 'home', title: 'Översikt', icon: 'home', pages: ['home'] },
    { id: 'players', title: 'Spelare', icon: 'people', pages: ['online', 'search', 'banned'] },
    { id: 'order', title: 'Ordning', icon: 'flag', pages: ['reports', 'notes', 'tags'] },
    { id: 'server', title: 'Servern', icon: 'server', pages: ['server', 'load'] },
    { id: 'dev', title: 'Dev', icon: 'board', pages: ['dev', 'epics', 'pulls'] },
    { id: 'town', title: 'Stan', icon: 'camera', pages: ['halsning', 'plays'] },
    { id: 'team', title: 'Team', icon: 'shield', pages: ['staff', 'log'] },
];

/** The menu for an admin or a moderator: the pages they have, no section without one. */
export function sectionsFor(admin: boolean): Section[] {
    return SECTIONS.map((s) => ({ ...s, pages: s.pages.filter((p) => admin || !PAGES[p].admin) })).filter((s) => s.pages.length);
}

/** The page an address is for; the overview for none, an unknown one or one they don't have. */
export function pageOf(hash: string, admin: boolean): Page {
    const at = hash.split('/')[0];
    const p = (Object.keys(PAGES) as Page[]).find((k) => PAGES[k].hash === at);
    return p && (admin || !PAGES[p].admin) ? p : 'home';
}

/** The card an address opens on the board (#dev/12); 0: none. */
export function cardOf(hash: string): number {
    const m = /^#dev\/([1-9]\d{0,6})$/.exec(hash);
    return m ? Number(m[1]) : 0;
}
export const cardHash = (n: number) => `${PAGES.dev.hash}/${n}`;
