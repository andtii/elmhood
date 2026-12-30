// Where a satellite is, from its orbital elements (TLE): SGP4 for low orbits, after Vallado et al., "Revisiting Spacetrack
// Report #3" (2006), with the WGS72 numbers. Not for orbits of 225 minutes or longer. Pure, tested against the sgp4 library.

const TAU = 2 * Math.PI, RAD = Math.PI / 180;
const RE = 6378.135, XKE = 60 / Math.sqrt(RE ** 3 / 398600.8), J2 = 0.001082616, J4 = -0.00000165597, J3OJ2 = -0.00000253881 / J2;

/** What the two lines say: ms, radians, radians a minute. */
export type Elements = { epoch: number; bstar: number; incl: number; node: number; ecc: number; argp: number; mean: number; motion: number };

/** Null when they aren't two lines of elements. */
export function readElements(l1: string, l2: string): Elements | null {
    if (l1.length < 68 || l2.length < 63 || !l1.startsWith('1 ') || !l2.startsWith('2 ')) return null;
    // columns are counted from 1 in the format's description
    const f = (l: string, from: number, to: number) => Number(l.slice(from - 1, to).trim());
    const yy = f(l1, 19, 20), b = /^\s*([+-]?)\s*(\d+)([+-]\d)\s*$/.exec(l1.slice(53, 61));
    const e = {
        epoch: Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (f(l1, 21, 32) - 1) * 86_400_000,
        bstar: b ? (b[1] === '-' ? -1 : 1) * Number(`0.${b[2]}`) * 10 ** Number(b[3]) : 0,
        incl: f(l2, 9, 16) * RAD, node: f(l2, 18, 25) * RAD, ecc: Number(`0.${l2.slice(26, 33).trim()}`),
        argp: f(l2, 35, 42) * RAD, mean: f(l2, 44, 51) * RAD, motion: f(l2, 53, 63) * TAU / 1440,
    };
    return Object.values(e).every(Number.isFinite) && e.motion > TAU / 225 ? e : null;
}

export type Vec = { x: number; y: number; z: number };

/** Its place (km from the Earth's middle, in the frame of the stars) at a moment (ms), or null once the sums break down. */
export function orbit(el: Elements): (ms: number, out?: Vec) => Vec | null {
    const { ecc, incl, argp, mean, node, bstar } = el;
    // the mean motion as Kozai had it, undone
    const om2 = 1 - ecc * ecc, root = Math.sqrt(om2), c = Math.cos(incl), c2 = c * c, c4 = c2 * c2, s = Math.sin(incl);
    const ak = (XKE / el.motion) ** (2 / 3), d1 = 0.75 * J2 * (3 * c2 - 1) / (root * om2), da = d1 / (ak * ak);
    const adel = ak * (1 - da * da - da * (1 / 3 + 134 * da * da / 81));
    const no = el.motion / (1 + d1 / (adel * adel)), ao = (XKE / no) ** (2 / 3), po = ao * om2;
    const con42 = 1 - 5 * c2, con41 = 3 * c2 - 1, x1 = 1 - c2, x7 = 7 * c2 - 1;
    // the air's drag
    const perigee = (ao * (1 - ecc) - 1) * RE, simple = perigee < 220;
    const low = perigee < 98 ? 20 : perigee < 156 ? perigee - 78 : 78, sfour = low / RE + 1;
    const pinv = 1 / (po * po), tsi = 1 / (ao - sfour), eta = ao * ecc * tsi, eta2 = eta * eta, eeta = ecc * eta, psi = Math.abs(1 - eta2);
    const coef = ((120 - low) / RE) ** 4 * tsi ** 4, coef1 = coef / psi ** 3.5;
    const cc1 = bstar * coef1 * no * (ao * (1 + 1.5 * eta2 + eeta * (4 + eta2)) + 0.375 * J2 * tsi / psi * con41 * (8 + 3 * eta2 * (8 + eta2)));
    const cc3 = ecc > 1e-4 ? -2 * coef * tsi * J3OJ2 * no * s / ecc : 0;
    const cc4 = 2 * no * coef1 * ao * om2 * (eta * (2 + 0.5 * eta2) + ecc * (0.5 + 2 * eta2) - J2 * tsi / (ao * psi)
        * (-3 * con41 * (1 - 2 * eeta + eta2 * (1.5 - 0.5 * eeta)) + 0.75 * x1 * (2 * eta2 - eeta * (1 + eta2)) * Math.cos(2 * argp)));
    const cc5 = 2 * coef1 * ao * om2 * (1 + 2.75 * (eta2 + eeta) + eeta * eta2);
    // the flattened Earth's pull
    const t1 = 1.5 * J2 * pinv * no, t2 = 0.5 * t1 * J2 * pinv, t3 = -0.46875 * J4 * pinv * pinv * no;
    const mdot = no + 0.5 * t1 * root * con41 + 0.0625 * t2 * root * (13 - 78 * c2 + 137 * c4);
    const wdot = -0.5 * t1 * con42 + 0.0625 * t2 * (7 - 114 * c2 + 395 * c4) + t3 * (3 - 36 * c2 + 49 * c4);
    const ndot = -t1 * c + (0.5 * t2 * (4 - 19 * c2) + 2 * t3 * (3 - 7 * c2)) * c, ncf = -3.5 * om2 * t1 * c * cc1;
    const wcf = bstar * cc3 * Math.cos(argp), mcf = ecc > 1e-4 ? -2 / 3 * coef * bstar / eeta : 0;
    const lcf = -0.25 * J3OJ2 * s * (3 + 5 * c) / Math.max(Math.abs(1 + c), 1.5e-12), acf = -0.5 * J3OJ2 * s;
    const delmo = (1 + eta * Math.cos(mean)) ** 3, sinmo = Math.sin(mean);
    const cc12 = cc1 * cc1, d2 = 4 * ao * tsi * cc12, k = d2 * tsi * cc1 / 3;
    const d3 = (17 * ao + sfour) * k, d4 = 0.5 * k * ao * tsi * (221 * ao + 31 * sfour) * cc1;
    const l3 = d2 + 2 * cc12, l4 = 0.25 * (3 * d3 + cc1 * (12 * d2 + 10 * cc12)), l5 = 0.2 * (3 * d4 + 12 * cc1 * d3 + 6 * d2 * d2 + 15 * cc12 * (2 * d2 + cc12));

    return (ms, out = { x: 0, y: 0, z: 0 }) => {
        const t = (ms - el.epoch) / 60_000, tt = t * t;
        const m0 = mean + mdot * t;
        let w = argp + wdot * t, m = m0, a = 1 - cc1 * t, e = bstar * cc4 * t, l = 1.5 * cc1 * tt;
        if (!simple) {
            const d = wcf * t + mcf * ((1 + eta * Math.cos(m0)) ** 3 - delmo);
            m += d; w -= d;
            a -= tt * (d2 + t * (d3 + t * d4));
            e += bstar * cc5 * (Math.sin(m) - sinmo);
            l += tt * t * (l3 + t * (l4 + t * l5));
        }
        const am = ao * a * a, em = Math.max(1e-6, ecc - e);
        if (!(em < 1) || !(am > 0)) return null;
        const n = node + ndot * t + ncf * tt;
        m += no * l;
        const ax = em * Math.cos(w), long = 1 / (am * (1 - em * em)), ay = em * Math.sin(w) + long * acf;
        // Kepler's equation
        const u = (m + w + long * lcf * ax) % TAU;
        let E = u, sE = 0, cE = 0;
        for (let i = 0; i < 10; i++) {
            sE = Math.sin(E); cE = Math.cos(E);
            const step = Math.max(-0.95, Math.min(0.95, (u - ay * cE + ax * sE - E) / (1 - cE * ax - sE * ay)));
            E += step;
            if (Math.abs(step) < 1e-12) break;
        }
        const el2 = ax * ax + ay * ay, pl = am * (1 - el2), beta = Math.sqrt(1 - el2);
        if (!(pl > 0)) return null;
        const r = am * (1 - ax * cE - ay * sE), q = (ax * sE - ay * cE) / (1 + beta);
        const su0 = Math.atan2(am / r * (sE - ay - ax * q), am / r * (cE - ax + ay * q)), s2 = Math.sin(2 * su0), cc = Math.cos(2 * su0);
        const h1 = 0.5 * J2 / pl, h2 = h1 / pl;
        const far = r * (1 - 1.5 * h2 * beta * con41) + 0.5 * h1 * x1 * cc;
        if (!(far >= 1)) return null;     // it has come down
        const su = su0 - 0.25 * h2 * x7 * s2, nn = n + 1.5 * h2 * c * s2, ii = incl + 1.5 * h2 * c * s * cc;
        const ss = Math.sin(su), cs = Math.cos(su), sn = Math.sin(nn), cn = Math.cos(nn), ci = Math.cos(ii), R = far * RE;
        out.x = R * (cn * cs - sn * ci * ss); out.y = R * (sn * cs + cn * ci * ss); out.z = R * Math.sin(ii) * ss;
        return out;
    };
}
