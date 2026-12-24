// One suite for Node, iOS and Android. Every engine gets its fastest documented setup,
// and index building is timed apart from searching. The caller passes the libraries in `libs`;
// one that failed to load is simply absent. Generators let a host breathe between rows.
const now = () => performance.now();
let sink = 0;

// Median of at least `min` runs, for at least `budget` ms, after one untimed run.
function median(fn, { min = 5, budget = 250 } = {}) {
  sink += fn();
  const t = [];
  const end = now() + budget;
  while (t.length < min || (now() < end && t.length < 400)) {
    const s = now();
    sink += fn();
    t.push(now() - s);
  }
  t.sort((a, b) => a - b);
  return +t[t.length >> 1].toFixed(3);
}

export function* markdownSuite(docs, render, libs) {
  const engines = { blood: (s) => render(s, 'gfm') };
  if (libs.marked) engines.marked = (s) => libs.marked.parse(s, { gfm: true });
  if (libs.MarkdownIt) {
    const it = new libs.MarkdownIt({ linkify: true });
    engines['markdown-it'] = (s) => it.render(s);
  }
  for (const [doc, src] of Object.entries(docs)) {
    const row = { suite: 'markdown', doc, chars: src.length };
    for (const [name, f] of Object.entries(engines)) row[name] = median(() => f(src).length);
    yield row;
  }
}

const queries = ['m', 'main', 'viewts', 'listview', 'androidruntime', 'src test'];

export function* fuzzySuite(paths, FuzzyIndex, libs, copies = [1, 4]) {
  const { fuzzysort, uFuzzy, Fzf } = libs;
  for (const n of copies) {
    const list = [];
    for (let c = 0; c < n; c++) for (const p of paths) list.push(n === 1 ? p : `ws${c}/${p}`);
    // By default uFuzzy allows no gaps inside a word, so `viewts` finds nothing. `intraIns` turns
    // gaps on, which is what the other engines do.
    const ufuzzyWith = (opts) => () => {
      const uf = new uFuzzy(opts);
      return (q) => {
        const [i, , order] = uf.search(list, q);
        return Math.min(50, (order ?? i ?? []).length);
      };
    };
    const setup = {
      blood: () => { const ix = new FuzzyIndex(list); return (q) => ix.search(q, 50).length; },
      fuzzysort: fuzzysort && (() => { const t = list.map((s) => fuzzysort.prepare(s)); return (q) => fuzzysort.go(q, t, { limit: 50 }).length; }),
      ufuzzy: uFuzzy && ufuzzyWith({}),
      'ufuzzy-gaps': uFuzzy && ufuzzyWith({ intraIns: Infinity }),
      fzf: Fzf && (() => { const f = new Fzf(list, { limit: 50 }); return (q) => f.find(q).length; }),
    };
    for (const [engine, make] of Object.entries(setup)) {
      if (!make) continue;
      const s = now();
      const find = make();
      const build = +(now() - s).toFixed(1);
      const per = {};
      const found = {};
      for (const q of queries) per[q] = median(() => find(q), { min: 3, budget: 120 });
      for (const q of queries) found[q] = find(q);
      const v = Object.values(per);
      yield { suite: 'fuzzy', items: list.length, engine, build, mean: +(v.reduce((a, b) => a + b) / v.length).toFixed(2), worst: Math.max(...v), per, found };
    }
  }
}
