// One steady number for a string, the same on every page, every server and every run: FNV-1a, 32 bits, unsigned.
// What follows from it (a car's colour, who walks where) follows from the string alone.

export function hashString(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
}
