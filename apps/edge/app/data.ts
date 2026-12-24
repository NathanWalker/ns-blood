import first from './generated/paths-1.json';
import second from './generated/paths-2.json';

export const paths: string[] = [...first, ...second];

/** NativeScript iOS has no ICU, so toLocaleString doesn't group digits there. */
export const count = String(paths.length).replace(/\B(?=(\d{3})+$)/g, ',');

export const intro = `# Rendered by Blood

This **Markdown** became HTML in *Blood*, on this device.

- [x] tables, tasks, ~~strikes~~
- [x] one source for phones and desktops

> One call in, one string out.
`;

/** Splits text into runs of matched and unmatched characters. */
export function runs(text: string, positions: number[]): { text: string; hit: boolean }[] {
  const hits = new Set(positions);
  const out: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const hit = hits.has(i);
    if (out.length && out[out.length - 1].hit === hit) out[out.length - 1].text += text[i];
    else out.push({ text: text[i], hit });
  }
  return out;
}
