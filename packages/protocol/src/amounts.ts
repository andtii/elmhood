// Amounts in Swedish, as the admin pages and a load test's report say them (pure, tested).

export const decimals = (v: number): string => (v >= 100 || Number.isInteger(v) ? String(Math.round(v)) : v.toFixed(v < 10 ? 1 : 0).replace('.', ','));
export const mb = (bytes: number) => `${decimals(bytes / 1_048_576)} MB`;
export const ms = (v: number) => `${decimals(v)} ms`;
export const percent = (v: number) => `${decimals(v * 100)} %`;
/** Characters a second, as good as bytes. */
export const rate = (v: number) => (v < 1_048_576 ? `${decimals(v / 1024)} kB/s` : `${decimals(v / 1_048_576)} MB/s`);
/** 0.0625 is "1/16 kärna". */
export const cores = (v: number) => (v >= 1 ? `${decimals(v)} kärnor` : Number.isInteger(1 / v) ? `1/${1 / v} kärna` : `${decimals(v * 100)} % av en kärna`);
