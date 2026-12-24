import { type Engine, joinLines } from './index';

/**
 * The plugins' own Node-API addons, found from the folder the desktop host was started in.
 * Returns null outside a checkout of the repository.
 */
export function addonEngine(list: string[]): Engine | null {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') return null;
  const { existsSync } = process.getBuiltinModule('node:fs');
  const { dirname, join } = process.getBuiltinModule('node:path');
  const file = (root: string, name: string) => join(root, 'packages', `nativescript-blood-${name}`, 'platforms', 'macos', `blood_${name}.node`);
  let root = process.cwd();
  while (!existsSync(file(root, 'fuzzy'))) {
    if (dirname(root) === root) return null;
    root = dirname(root);
  }
  const require = process.getBuiltinModule('node:module').createRequire(join(root, 'package.json'));
  const fuzzy = require(file(root, 'fuzzy'));
  const markdown = require(file(root, 'markdown'));
  const packed: ArrayBuffer = fuzzy.pack(joinLines(list), list.length);
  return {
    label: 'native Node-API addon',
    search(query, limit) {
      const out = new ArrayBuffer(limit * 8);
      const n: number = fuzzy.rank(query, packed, list.length, out);
      const pairs = new Uint32Array(out);
      return Array.from({ length: n }, (_, i) => {
        const line = list[pairs[i * 2]];
        const hits = new ArrayBuffer(line.length * 4);
        return { index: pairs[i * 2], positions: Array.from(new Uint32Array(hits, 0, fuzzy.positions(query, line, hits))) };
      });
    },
    render: (source) => markdown.render(source, 2),
  };
}
