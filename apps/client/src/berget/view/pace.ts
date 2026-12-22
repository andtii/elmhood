// How large the picture is drawn: smaller when the machine doesn't keep up, larger again when it does.
// Where the browser tells how long the graphics card worked, that decides; where it doesn't (Safari), a
// larger picture is tried now and then, and more and more seldom when it turned out too large. Pure.
export class Pace {
    /** share of the points drawn along each side, 1 in full */
    scale = 1;
    private sum = 0; private seen = 0; private before = 0; private late = 0; private fine = 0; private rest = 0; private wait = 4; private tried = 0;

    /** Told of a picture's time (ms, and the graphics card's own, 0: not known); true: the size is another now. */
    tell(ms: number, gpu: number): boolean {
        if (ms > 200) return false; // the page was hidden
        const blind = !(gpu > 0), step = blind ? 0.92 : 0.88; this.sum += ms; if (++this.seen < (blind ? 45 : 90)) return false;
        const mean = this.sum / this.seen, was = this.scale; this.sum = this.seen = 0; if (this.rest > 0) this.rest--; if (this.tried > 0) this.tried--;
        if (this.before) {
            // a smaller picture that made it no quicker is given back: then it isn't the picture that is slow
            if (mean > this.before * 0.97 && mean > 17.6) { this.scale = Math.min(1, this.scale / step); this.rest = blind ? 30 : Infinity; }
            this.before = 0;
        } else if (mean < 17.4 && this.scale < 1 && (blind || gpu < 12.5)) {
            this.late = 0; if (++this.fine > (blind ? this.wait : 5)) { this.fine = 0; this.scale = Math.min(1, this.scale / step); this.tried = 4; }
        } else if (mean <= (blind ? 17.9 : 19.5)) this.late = 0; // one slow moment is no slow machine
        else if (!this.rest && ++this.late > (blind ? 1 : 2) && this.scale > 0.55 && (blind || gpu >= 13)) {
            if (this.tried) this.wait = Math.min(60, this.wait * 2);
            this.late = this.fine = 0; this.before = mean; this.scale *= step;
        }
        return this.scale !== was;
    }
}
