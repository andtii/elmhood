// sin, cos and the like with sums and square roots alone: Velt has none of them, and the browsers' own differ in the
// last digits. As good as the browsers' (some 1e-15), for places on the earth (sweref.ts) and the bends of a bus's way
// (packages/buses). A game's step has quicker, rougher ones (packages/gamekit/src/num.ts).

const PI = 3.141592653589793;

/** sin, for angles of a few turns at most. */
export function sin(a: number): number {
    // to -PI/2..PI/2, a third of that, and back: sin 3x = 3 sin x - 4 sin³ x
    let x = a - Math.round(a / (2 * PI)) * 2 * PI;
    if (x > PI / 2) x = PI - x;
    else if (x < -PI / 2) x = -PI - x;
    x = x / 3;
    let term = x, sum = x;
    for (let k = 2; k < 18; k += 2) {
        term = (-term * x * x) / (k * (k + 1));
        sum += term;
    }
    return sum * (3 - 4 * sum * sum);
}
export function cos(a: number): number { return sin(a + PI / 2); }

export function atan(v: number): number {
    // halved three times, then its series
    let x = v;
    for (let k = 0; k < 3; k++) x = x / (1 + Math.sqrt(1 + x * x));
    let power = x, sum = x;
    for (let k = 3; k < 31; k += 2) {
        power = -power * x * x;
        sum += power / k;
    }
    return 8 * sum;
}
/** acos, of anything from -1 to 1. */
export function acos(c: number): number {
    if (c >= 1) return 0;
    if (c <= -1) return PI;
    return 2 * atan(Math.sqrt((1 - c) / (1 + c)));
}

/** exp, for -30..30. */
export function exp(v: number): number {
    let x = v / 64, term = 1, sum = 0;
    for (let k = 1; k < 14; k++) {
        term = (term * x) / k;
        sum += term;
    }
    // e^2x - 1 from e^x - 1, six times: nothing is lost where x is small
    for (let k = 0; k < 6; k++) sum = sum * (2 + sum);
    return 1 + sum;
}
export function sinh(x: number): number {
    if (Math.abs(x) > 1) return (exp(x) - exp(-x)) / 2;
    let term = x, sum = x;
    for (let k = 2; k < 20; k += 2) {
        term = (term * x * x) / (k * (k + 1));
        sum += term;
    }
    return sum;
}
export function cosh(x: number): number { return (exp(x) + exp(-x)) / 2; }

/** atanh, for up to half: Sweden is within 0.1. */
export function atanh(x: number): number {
    let power = x, sum = x;
    for (let k = 3; k < 61; k += 2) {
        power *= x * x;
        sum += power / k;
    }
    return sum;
}
