import { count, paths } from './data';
import type { Engine } from './engine';
import document from './generated/document.json';
import { fuzzysort, MarkdownIt } from './generated/js-libraries';

export interface Lap {
  title: string;
  blood: number;
  js: number;
  library: string;
}

const doc = document.text;
const queries = ['m', 'main', 'viewts', 'listview', 'androidruntime', 'src test'];
const pause = () => new Promise((r) => setTimeout(r, 30));

async function median(run: () => unknown): Promise<number> {
  await run();
  const times: number[] = [];
  const end = performance.now() + 400;
  while (times.length < 5 || (performance.now() < end && times.length < 200)) {
    const t = performance.now();
    const r = run();
    if (r instanceof Promise) await r;
    times.push(performance.now() - t);
  }
  return times.sort((a, b) => a - b)[times.length >> 1];
}

/** Same work on both sides, timed from the app: Blood's times include every bridge it crosses. */
export async function race(engine: Engine, onLap: (lap: Lap) => void) {
  const it = new MarkdownIt({ linkify: true });
  await pause();
  const blood = await median(() => engine.render(doc));
  await pause();
  onLap({ title: 'Markdown, 200 KB', blood, js: await median(() => it.render(doc)), library: 'markdown-it' });

  const prepared = paths.map((p) => fuzzysort.prepare(p));
  let ours = 0;
  let theirs = 0;
  for (const q of queries) {
    await pause();
    ours += await median(() => engine.search(q, 50));
    // `indexes` is what fuzzysort needs for highlighting, which Blood's time includes.
    theirs += await median(() => fuzzysort.go(q, prepared, { limit: 50 }).map((r: any) => Array.from(r.indexes)));
  }
  onLap({ title: `Search, ${count} paths`, blood: ours / queries.length, js: theirs / queries.length, library: 'fuzzysort' });
}

export const ms = (n: number) => `${n < 10 ? n.toFixed(2) : n.toFixed(1)} ms`;

export function verdict({ blood, js }: Lap): string {
  const [fast, slow, who] = blood <= js ? [blood, js, 'Blood'] : [js, blood, 'JavaScript'];
  return `${who} ${(slow / fast).toFixed(1)}× faster`;
}
