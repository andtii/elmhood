// The options a tool is started with.

/** What follows `--name` on the command line; undefined without it. */
export const opt = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`, 2); return i < 0 ? undefined : process.argv[i + 1]; };
/** Whether `--name` is there. */
export const flag = (name: string) => process.argv.includes(`--${name}`, 2);
