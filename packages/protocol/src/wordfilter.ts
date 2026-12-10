// The word filter for what players write to each other (the chat): does a line hold a word from a
// private list? The list is the one for names (the NAME_BLOCKLIST secret, in the format of
// parseBlocklist in names.ts) and is never in the repo: a public list is a cheat sheet.
//
// Lines are compared folded, so simple tricks don't get a word through: case, accents, letters that
// only look alike (Cyrillic, Greek, full width, 𝓼𝓬𝓻𝓲𝓹𝓽, 1337), letters drawn out (baaad), spaces,
// dots or emoji between the letters (b a d, b.a.d), characters that don't show.
//
// Written as plain TypeScript that the Velt server compiles too (like bodies.ts): no regular
// expressions, no String.normalize.

/** Characters that count as a letter (the first of each line), after lower-casing. */
const ALIKE = [
    'aªàáâãäåāăąǎǟǡǻȁȃȧᴬᵃḁạảấầẩẫậắằẳẵặₐⓐаαɑᴀᗩ@4', 'bᴮᵇḃḅḇℬⓑвьβʙƀ', 'cçćĉċčᶜḉℂℭⅽⓒсϲᴄ¢©', 'dďᴰᵈḋḍḏḑḓⅅⅆⅾⓓԁđðᴅ',
    'eèéêëēĕėęěȅȇȩᴱᵉḕḗḙḛḝẹẻẽếềểễệₑℯℰⅇⓔеёєεᴇəэ3€', 'fᶠḟℱⓕƒꜰ', 'gĝğġģǧǵᴳᵍḡℊⓖɡɢԍ', 'hĥȟʰᴴḣḥḧḩḫẖₕℋℌℍℎⓗнһħηʜ',
    'iìíîïĩīĭįǐȉȋᴵᵢḭḯỉịⁱℐℑℹⅈⅰⓘіїιıɪ', 'jĵǰʲᴶⅉⓙⱼјᴊ', 'kķǩᴷᵏḱḳḵₖⓚкκᴋ', 'lĺļľˡᴸḷḹḻḽₗℒℓⅼⓛłʟ£',
    'mᴹᵐḿṁṃₘℳⅿⓜмᴍ', 'nñńņňǹᴺṅṇṉṋⁿₙℕⓝпɴ', 'oºòóôõöōŏőơǒǫǭȍȏȫȭȯȱᴼᵒṍṏṑṓọỏốồổỗộớờởỡợₒℴⓞоοøσᴏ0', 'pᴾᵖṕṗₚℙⓟрρᴘ',
    'qℚⓠԛ', 'rŕŗřȑȓʳᴿᵣṙṛṝṟℛℜℝⓡгʀ®', 'sśŝşšſșˢṡṣṥṧṩẛₛⓢѕꜱς5$', 'tţťțᵀᵗṫṭṯṱẗₜⓣтτᴛ7', 'uùúûüũūŭůűųưǔǖǘǚǜȕȗᵁᵘᵤṳṵṷṹṻụủứừửữựⓤυцᴜ',
    'vᵛᵥṽṿⅴⓥⱽνᴠ', 'wŵʷᵂẁẃẅẇẉẘⓦԝωᴡшщ', 'xˣẋẍₓⅹⓧхχ', 'yýÿŷȳʸẏẙỳỵỷỹⓨуγʏ', 'zźżžᶻẑẓẕℤℨⓩζᴢ',
];
/** Characters that count as two letters: the character, then the two. */
const DOUBLE = ['æae', 'œoe', 'ßss', 'þth'];

const A = 97, ZERO = 48, NINE = 57, ONE = 49, L = 108, I = 105;
/** An i or an l: a 1 that isn't in a number. */
const I_OR_L = 1;
/** `!` before a letter inside a word stands for i or l, as 1 and `|` do. */
const STROKE = 33;
/** What a character folds into that comes between words. */
const GAP = 0;
/** å, ä and ö. */
const AA = 229, AE = 228, OE = 246;

/** Characters that don't show, or only add to the one before: accents, joiners, skin colours. */
function unseen(c: number): boolean {
    return c == 0xad || (c >= 0x300 && c <= 0x36f) || (c >= 0x180b && c <= 0x180e) || (c >= 0x1ab0 && c <= 0x1aff) || (c >= 0x1dc0 && c <= 0x1dff)
        || (c >= 0x200b && c <= 0x200f) || (c >= 0x202a && c <= 0x202e) || (c >= 0x2060 && c <= 0x206f) || (c >= 0x20d0 && c <= 0x20ff) || (c >= 0xfe00 && c <= 0xfe0f)
        || c == 0xfeff || (c >= 0x1f3fb && c <= 0x1f3ff) || c >= 0xe0000;
}

/** Whole alphabets in other shapes: full width, mathematical, parenthesized, squared, flags. */
function alphabet(c: number): number {
    if (c >= 0xff21 && c <= 0xff3a) return A + c - 0xff21;
    if (c >= 0xff41 && c <= 0xff5a) return A + c - 0xff41;
    if (c >= 0x1d400 && c <= 0x1d6a3) return A + (c - 0x1d400) % 26;
    if (c >= 0x249c && c <= 0x24b5) return A + c - 0x249c;
    if (c >= 0x1f110 && c <= 0x1f129) return A + c - 0x1f110;
    if (c >= 0x1f130 && c <= 0x1f149) return A + c - 0x1f130;
    if (c >= 0x1f150 && c <= 0x1f169) return A + c - 0x1f150;
    if (c >= 0x1f170 && c <= 0x1f189) return A + c - 0x1f170;
    if (c >= 0x1f1e6 && c <= 0x1f1ff) return A + c - 0x1f1e6;
    if (c >= 0xff10 && c <= 0xff19) return ZERO + c - 0xff10;
    if (c >= 0x1d7ce && c <= 0x1d7ff) return ZERO + (c - 0x1d7ce) % 10;
    return GAP;
}

function isLetter(c: number): boolean {
    return c >= A && c < A + 26;
}

function isDigit(c: number): boolean {
    return c >= ZERO && c <= NINE;
}

/** A folded line: its characters without the gaps, and which word each of them is in. `own`: the
 *  same characters with å, ä and ö as letters of their own, for words that count only whole. */
class Folded {
    chars: number[] = [];
    own: number[] = [];
    word: number[] = [];
}

/** Longest listed word (the search keeps one bit per letter). */
const MAX_WORD = 30;

/** A listed word, folded. `whole`: only as a word of its own; `number`: digits only. */
class Listed {
    length: number;
    whole: boolean;
    number: boolean;
    /** for each character: the places in the word it fits, bit k for the k-th (from 0) */
    fits: number[] = [];
    constructor(chars: number[], whole: boolean) {
        this.length = chars.length;
        this.whole = whole;
        let digits = true;
        for (let c = 0; c < 256; c++) this.fits.push(0);
        for (let k = 0; k < chars.length; k++) {
            const c = chars[k]!;
            const bit = 1 << k;
            digits = digits && isDigit(c);
            this.fits[c] = this.fits[c]! | bit;
            if (c == I || c == L) this.fits[I_OR_L] = this.fits[I_OR_L]! | bit;
            if (c == I_OR_L) {
                this.fits[I] = this.fits[I]! | bit;
                this.fits[L] = this.fits[L]! | bit;
            }
        }
        this.number = digits;
    }
}

export class WordFilter {
    private alike: Map<number, number> = new Map<number, number>();
    private double: Map<number, number[]> = new Map<number, number[]>();
    private list: Listed[] = [];

    /** `list`: words separated by commas or new lines; one that starts with `=` counts only as a
     *  whole word, its å, ä and ö being letters of their own (with =hora one can still write
     *  "höra"), every other one anywhere; lines that start with # are comments. */
    constructor(list: string) {
        for (const row of ALIKE) {
            let letter = -1;
            for (const ch of row) {
                if (letter < 0) letter = ch.charCodeAt(0);
                this.alike.set(ch.codePointAt(0) ?? 0, letter);
            }
        }
        for (const row of DOUBLE) this.double.set(row.charCodeAt(0), [row.charCodeAt(1), row.charCodeAt(2)]);
        for (const line of list.split('\n')) {
            for (const part of line.split(',')) {
                const w = part.trim();
                if (w == '' || w.startsWith('#')) continue;
                const whole = w.startsWith('=');
                const f = this.fold(whole ? w.slice(1) : w);
                if (f.chars.length > 1 && f.chars.length <= MAX_WORD) this.list.push(new Listed(whole ? f.own : f.chars, whole));
            }
        }
    }

    /** How many words are on the list. */
    size(): number {
        return this.list.length;
    }

    /** Whether `text` holds a word on the list. */
    hit(text: string): boolean {
        if (this.list.length == 0) return false;
        const f = this.fold(text);
        for (const w of this.list) {
            for (let i = 0; i < f.chars.length; i++) {
                if (startsAt(w, f, i)) return true;
            }
        }
        return false;
    }

    private fold(text: string): Folded {
        // each character as a letter, a digit, STROKE or GAP
        const raw: number[] = [];
        for (const ch of text.toLowerCase()) {
            const c = ch.codePointAt(0) ?? 0;
            if (unseen(c)) continue;
            const two = this.double.get(c);
            if (two != null) {
                for (const t of two) raw.push(t);
                continue;
            }
            const shape = alphabet(c);
            if (shape != GAP) raw.push(shape);
            else if (c == AA || c == AE || c == OE) raw.push(c);
            else if (c == 124) raw.push(I_OR_L);
            else if (c == STROKE) raw.push(STROKE);
            else if (isDigit(c) || isLetter(c)) raw.push(c);
            else raw.push(this.alike.get(c) ?? GAP);
        }
        const out = new Folded();
        let word = 0;
        let i = 0;
        while (i < raw.length) {
            if (raw[i] == GAP || raw[i] == STROKE) {
                i += 1;
                continue;
            }
            // a word: up to the next gap, or a stroke that isn't inside it
            let end = i;
            let digits = true;
            while (end < raw.length && raw[end] != GAP && (raw[end] != STROKE || (end + 1 < raw.length && raw[end + 1] != GAP && raw[end + 1] != STROKE))) {
                digits = digits && isDigit(raw[end]!);
                end += 1;
            }
            // a number stays a number; else digits are letters
            for (let j = i; j < end; j++) {
                const c = raw[j]!;
                let k = c;
                if (c == STROKE) k = I_OR_L;
                else if (isDigit(c) && (!digits || end - i == 1)) k = c == ONE ? I_OR_L : this.alike.get(c) ?? c;
                out.own.push(k);
                out.chars.push(k == AA || k == AE || k == OE ? this.alike.get(k) ?? k : k);
                out.word.push(word);
            }
            word += 1;
            i = end;
        }
        return out;
    }
}

/** Whether the listed word is in the line from character `i` on. */
function startsAt(w: Listed, f: Folded, i: number): boolean {
    const last = 1 << (w.length - 1);
    // bit k of `at`: the word up to its k-th letter leads up to here, each letter once or drawn out
    const chars = w.whole ? f.own : f.chars;
    let at = w.fits[chars[i]!]! & 1;
    let j = i;
    while (at != 0) {
        j += 1;
        if ((at & last) != 0 && counts(w, f, i, j)) return true;
        if (j >= f.chars.length) return false;
        at = (at | (at << 1)) & w.fits[chars[j]!]!;
    }
    return false;
}

/** Whether characters [i, end) of the line, which spell the listed word, count as it. */
function counts(w: Listed, f: Folded, i: number, end: number): boolean {
    const atStart = i == 0 || f.word[i - 1] != f.word[i];
    const atEnd = end == f.chars.length || f.word[end - 1] != f.word[end];
    const oneWord = f.word[i] == f.word[end - 1];
    if (oneWord && !w.whole) return true;
    if (!oneWord && w.number) return false; // 14:88 is a time
    if (w.whole) {
        // drawn out by one letter it is another word (=tit: "titt")
        if (!atStart || !atEnd || end - i == w.length + 1) return false;
        if (oneWord) return true;
    }
    // over several words: all of each of them ("ba d"), or letters standing alone ("x b a d x"), so
    // that two ordinary words that happen to meet pass
    let alone = 0;
    for (let j = i; j < end; j++) {
        if ((j == 0 || f.word[j - 1] != f.word[j]) && (j + 1 == f.chars.length || f.word[j + 1] != f.word[j])) alone += 1;
    }
    return w.whole ? alone == end - i && alone > 2 : (atStart && atEnd) || alone > 1;
}
