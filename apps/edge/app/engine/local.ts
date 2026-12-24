import fuzzy from '../generated/fuzzy-wasm';
import markdown from '../generated/markdown-wasm';
import { type Engine, joinLines } from './index';
import { createHost } from './wasm-host';

/** WebAssembly in the app's own V8: Android, and desktops without the addon. */
export function localEngine(list: string[]): Engine {
  const host = createHost(fuzzy, markdown);
  host.load(joinLines(list), list.length);
  return { label: 'WebAssembly in V8', search: host.search, render: host.render };
}
