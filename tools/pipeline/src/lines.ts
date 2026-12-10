/** JSON with one array element per line: compact, yet diffs and merges line by line. */
export function writeLines(head: Record<string, unknown>, lists: Record<string, unknown[]>): string {
  const parts = Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  for (const [k, arr] of Object.entries(lists))
    parts.push(arr.length ? `  ${JSON.stringify(k)}: [\n${arr.map((x) => '    ' + JSON.stringify(x)).join(',\n')}\n  ]` : `  ${JSON.stringify(k)}: []`);
  return `{\n${parts.join(',\n')}\n}\n`;
}

