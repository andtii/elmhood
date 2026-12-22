// A binary heap of numbers by their keys: the one with the smallest key comes out first, and of those
// with the same key the smallest number, so ties come out the same everywhere. For the searches for a
// way: the walking net's (net.ts) and the taxi's through the streets.
export class Heap {
    private K: number[] = [];
    private V: number[] = [];

    get size(): number { return this.K.length; }
    clear() { this.K.length = 0; this.V.length = 0; }

    push(key: number, v: number) {
        const { K, V } = this;
        let i = K.length;
        K.push(key); V.push(v);
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (!less(K, V, i, p)) break;
            swap(K, V, i, p);
            i = p;
        }
    }

    /** Takes the first one out. Only when there is one (`size`). */
    pop(): number {
        const { K, V } = this, v = V[0]!, n = K.length - 1;
        swap(K, V, 0, n);
        K.pop(); V.pop();
        let i = 0;
        for (;;) {
            const l = i * 2 + 1, r = l + 1;
            let m = i;
            if (l < n && less(K, V, l, m)) m = l;
            if (r < n && less(K, V, r, m)) m = r;
            if (m === i) break;
            swap(K, V, i, m);
            i = m;
        }
        return v;
    }
}

function less(K: number[], V: number[], i: number, j: number) { return K[i]! < K[j]! || (K[i] === K[j] && V[i]! < V[j]!); }
function swap(K: number[], V: number[], i: number, j: number) {
    const k = K[i]!, v = V[i]!;
    K[i] = K[j]!; V[i] = V[j]!; K[j] = k; V[j] = v;
}
