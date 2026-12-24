import { Button, Color, FormattedString, Frame, GridLayout, HtmlView, ItemSpec, Label, ListView, Page, ScrollView, SegmentedBar, SegmentedBarItem, Span, StackLayout, TextField, type View } from '@nativescript/core';
import { count, intro, paths, runs } from './data';
import type { Engine } from './engine';
import type { Found } from './engine/wasm-host';
import { ms, race, verdict } from './race';

/** iOS shows HTML in Times unless told otherwise; Android already uses the system font. */
const systemFont = __APPLE__ ? '<style>body { font: -apple-system-body; }</style>' : '';
const accent = new Color('#b3122b');

function make<T extends View>(view: T, className: string, props: Partial<T> = {}): T {
  view.className = className;
  return Object.assign(view, props);
}

function grid(rows: ('auto' | 'star')[], children: View[]): GridLayout {
  const g = new GridLayout();
  rows.forEach((r) => g.addRow(new ItemSpec(1, r)));
  children.forEach((c, i) => {
    GridLayout.setRow(c, i);
    g.addChild(c);
  });
  return g;
}

function searchPane() {
  const field = make(new TextField(), 'field', { hint: `Search ${count} file paths`, autocorrect: false, autocapitalizationType: 'none', returnKeyType: 'done' });
  const status = make(new Label(), 'status', { text: 'Starting Blood…' });
  const list = make(new ListView(), 'list');
  let engine: Engine | undefined;
  let latest = 0;

  list.on('itemLoading', (args: any) => {
    const label: Label = args.view ?? make(new Label(), 'path', { textWrap: true });
    const { index, positions } = list.items[args.index] as Found;
    const text = new FormattedString();
    for (const run of runs(paths[index], positions)) {
      const span = new Span();
      span.text = run.text;
      if (run.hit) {
        span.fontWeight = 'bold';
        span.color = accent;
      }
      text.spans.push(span);
    }
    label.formattedText = text;
    args.view = label;
  });

  const update = async () => {
    if (!engine) return;
    const turn = ++latest;
    const t = performance.now();
    const found = await engine.search(field.text ?? '', 50);
    // A slower answer to an earlier keystroke must not replace a newer one.
    if (turn !== latest) return;
    status.text = `${ms(performance.now() - t)} · ${engine.label}`;
    list.items = found;
  };
  field.on('textChange', update);
  return {
    view: grid(['auto', 'auto', 'star'], [field, status, list]),
    start(e: Engine) {
      engine = e;
      field.text = 'viewts';
      return update();
    },
    fail: (message: string) => (status.text = message),
  };
}

function markdownPane() {
  const html = make(new HtmlView(), 'html');
  const scroll = new ScrollView();
  scroll.content = html as any;
  return { view: scroll, start: async (e: Engine) => (html.html = systemFont + (await e.render(intro))) };
}

function racePane() {
  const go = make(new Button(), 'go', { text: 'Race JavaScript', isEnabled: false });
  const laps = new StackLayout();
  const note = make(new Label(), 'note', { textWrap: true, text: 'Same input, same phone. Blood runs here as WebAssembly, and its times include getting in and out of it. A plugin in your own app runs native code instead.' });
  let engine: Engine | undefined;
  const line = (className: string, text: string) => laps.addChild(make(new Label(), className, { text, textWrap: true }));
  const start = async () => {
    if (!engine || !go.isEnabled) return;
    go.isEnabled = false;
    go.text = 'Racing…';
    laps.removeChildren();
    try {
      await race(engine, (lap) => {
        line('lap-title', lap.title);
        line('lap-verdict', verdict(lap));
        line('lap-times', `Blood ${ms(lap.blood)} · ${lap.library} ${ms(lap.js)}`);
        console.log(`RACE ${JSON.stringify(lap)}`);
      });
    } catch (e) {
      line('lap-times', `Stopped: ${e}`);
      throw e;
    } finally {
      go.isEnabled = true;
      go.text = 'Race again';
    }
  };
  go.on('tap', start);
  const body = new StackLayout();
  [go, laps, note].forEach((v) => body.addChild(v));
  const scroll = new ScrollView();
  scroll.content = body as any;
  return {
    view: scroll,
    start(e: Engine) {
      engine = e;
      go.isEnabled = true;
    },
  };
}

async function startEngine(page: Page): Promise<Engine> {
  if (__APPLE__) {
    const { webViewEngine } = await import('./engine/web-view');
    return webViewEngine(paths, (web) => (page.ios as UIViewController).view.insertSubviewAtIndex(web, 0));
  }
  return (await import('./engine/local')).localEngine(paths);
}

export function createRoot(): View {
  const page = new Page();
  page.actionBarHidden = true;
  const search = searchPane();
  const markdown = markdownPane();
  const racing = racePane();
  const panes: View[] = [search.view, markdown.view, racing.view];
  const tabs = make(new SegmentedBar(), 'tabs');
  tabs.items = ['Search', 'Markdown', 'Race'].map((title) => {
    const item = new SegmentedBarItem();
    item.title = title;
    return item;
  });
  const stage = new GridLayout();
  panes.forEach((p) => stage.addChild(p));
  const show = (at: number) => panes.forEach((p, i) => (p.visibility = i === at ? 'visible' : 'collapse'));
  tabs.on('selectedIndexChange', () => show(tabs.selectedIndex));
  show(0);
  page.content = grid(['auto', 'auto', 'star'], [make(new Label(), 'title', { text: 'Blood × NativeScript' }), tabs, stage]);

  page.once('loaded', () => {
    startEngine(page).then(
      async (engine) => {
        // The first call compiles the module; run it before anything is timed on screen.
        await engine.search('warm up', 1);
        await search.start(engine);
        await markdown.start(engine);
        racing.start(engine);
      },
      (error) => {
        search.fail(`Blood didn't start: ${error}`);
        console.error(error);
      },
    );
  });
  const frame = new Frame();
  frame.navigate({ create: () => page, animated: false });
  return frame;
}
