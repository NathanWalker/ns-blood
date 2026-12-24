import { Application, Button, Color, FormattedString, GridLayout, HtmlView, ItemSpec, Label, ListView, Page, ScrollView, SegmentedBar, SegmentedBarItem, Span, TextField, Utils } from '@nativescript/core';
import { FuzzyIndex, FuzzyMatch } from 'nativescript-blood-fuzzy';
import { render } from 'nativescript-blood-markdown';
import paths from '../../../bench/data/paths.json';
import { runBench } from './bench';

const sample = '# Rendered by Blood\n\nThis **Markdown** became HTML in *native code*.\n\n- [x] tables, tasks, ~~strikes~~\n- [x] same source on iOS and Android\n\n> One call in, one string out.\n';
const accent = new Color('#b3122b');

function row(grid: GridLayout, view: any, r: number) {
  GridLayout.setRow(view, r);
  grid.addChild(view);
}

function scrolling(content: any) {
  const scroll = new ScrollView();
  scroll.content = content;
  return scroll;
}

function searchPane() {
  const grid = new GridLayout();
  grid.addRow(new ItemSpec(1, 'auto'));
  grid.addRow(new ItemSpec(1, 'auto'));
  grid.addRow(new ItemSpec(1, 'star'));
  const index = new FuzzyIndex(paths);
  const field = new TextField();
  field.hint = `Search ${paths.length} file paths`;
  field.autocorrect = false;
  field.autocapitalizationType = 'none';
  field.margin = 12;
  field.fontSize = 18;
  const status = new Label();
  status.margin = '0 16 8 16';
  status.color = accent;
  const list = new ListView();
  let query = '';
  list.on('itemLoading', (args: any) => {
    const label: Label = args.view ?? new Label();
    const match = list.items[args.index] as FuzzyMatch<string>;
    const hit = new Set(index.positions(query, match.item));
    const text = new FormattedString();
    for (let i = 0, from = 0; i <= match.item.length; i++) {
      if (i === match.item.length || (i > from && hit.has(i) !== hit.has(from))) {
        const span = new Span();
        span.text = match.item.slice(from, i);
        if (hit.has(from)) {
          span.fontWeight = 'bold';
          span.color = accent;
        }
        text.spans.push(span);
        from = i;
      }
    }
    label.formattedText = text;
    label.textWrap = true;
    label.padding = '10 16';
    args.view = label;
  });
  const update = () => {
    query = field.text ?? '';
    const t = performance.now();
    const found = index.search(query, 50);
    status.text = `${(performance.now() - t).toFixed(2)} ms on the UI thread`;
    list.items = found;
  };
  field.on('textChange', update);
  row(grid, field, 0);
  row(grid, status, 1);
  row(grid, list, 2);
  field.text = 'viewts';
  update();
  return grid;
}

function markdownPane() {
  const html = new HtmlView();
  html.margin = 16;
  html.html = render(sample);
  return scrolling(html);
}

function benchPane() {
  const grid = new GridLayout();
  grid.addRow(new ItemSpec(1, 'auto'));
  grid.addRow(new ItemSpec(1, 'star'));
  const go = new Button();
  go.text = 'Run benchmarks';
  const out = new Label();
  out.textWrap = true;
  out.margin = 16;
  out.fontFamily = __APPLE__ ? 'Menlo' : 'monospace';
  out.fontSize = 12;
  out.text = '';
  const start = () => {
    go.isEnabled = false;
    runBench(
      paths,
      ({ per, found, ...r }) => (out.text += JSON.stringify(r) + '\n\n'),
      () => (go.isEnabled = true),
    );
  };
  go.on('tap', start);
  row(grid, go, 0);
  row(grid, scrolling(out), 1);
  return { grid, start };
}

/** `--bench` as a launch argument (iOS) or a `bench` string extra (Android) starts the suite. */
function benchRequested(): boolean {
  if (__APPLE__) return Utils.ios.collections.nsArrayToJSArray(NSProcessInfo.processInfo.arguments).includes('--bench');
  return !!Utils.android.getCurrentActivity()?.getIntent()?.hasExtra('bench');
}

Application.run({
  create: () => {
    const page = new Page();
    page.actionBarHidden = true;
    const root = new GridLayout();
    root.addRow(new ItemSpec(1, 'auto'));
    root.addRow(new ItemSpec(1, 'star'));
    const bench = benchPane();
    const panes = [searchPane(), markdownPane(), bench.grid];
    const tabs = new SegmentedBar();
    tabs.margin = 12;
    if (__ANDROID__) tabs.selectedBackgroundColor = new Color('#f3b8c1');
    tabs.items = ['Fuzzy', 'Markdown', 'Benchmark'].map((title) => {
      const item = new SegmentedBarItem();
      item.title = title;
      return item;
    });
    const show = (i: number) => panes.forEach((p, n) => (p.visibility = n === i ? 'visible' : 'collapse'));
    tabs.on('selectedIndexChange', () => show(tabs.selectedIndex));
    row(root, tabs, 0);
    for (const p of panes) row(root, p, 1);
    show(0);
    page.content = root;
    page.once('loaded', () => setTimeout(() => benchRequested() && ((tabs.selectedIndex = 2), bench.start()), 4000));
    return page;
  },
});
