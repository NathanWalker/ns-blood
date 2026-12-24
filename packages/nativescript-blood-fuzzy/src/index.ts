declare const __APPLE__: boolean;

export interface FuzzyMatch<T> {
  item: T;
  index: number;
  score: number;
}

interface Addon {
  pack(lines: string, count: number): ArrayBuffer | undefined;
  rank(query: string, index: ArrayBuffer, count: number, out: ArrayBuffer): number | undefined;
  positions(query: string, line: string, out: ArrayBuffer): number | undefined;
}

let addon: Addon | undefined;

function native(): Addon {
  return (addon ??= (globalThis as any).require(__APPLE__ ? 'blood_fuzzy' : 'system_lib://libblood_fuzzy.so') as Addon);
}

function check<V>(value: V | undefined): V {
  if (value === undefined) throw new Error('blood-fuzzy: native call failed');
  return value;
}

/**
 * A searchable list. The text is packed once into an ArrayBuffer that JS owns, so a search is
 * one native call however long the list is, and the index is garbage collected like any object.
 */
export class FuzzyIndex<T = string> {
  private readonly packed: ArrayBuffer;
  private out = new ArrayBuffer(0);

  constructor(private readonly items: readonly T[], private readonly text: (item: T) => string = String) {
    let lines = '';
    for (const item of items) lines += text(item).replace(/\n/g, ' ') + '\n';
    this.packed = check(native().pack(lines, items.length));
  }

  /** Best matches first. Every word of the query must match; upper case makes a word case-sensitive. */
  search(query: string, limit = 50): FuzzyMatch<T>[] {
    if (this.out.byteLength !== limit * 8) this.out = new ArrayBuffer(limit * 8);
    const n = check(native().rank(query, this.packed, this.items.length, this.out));
    const pairs = new Uint32Array(this.out);
    const result: FuzzyMatch<T>[] = [];
    for (let i = 0; i < n; i++) {
      const index = pairs[i * 2];
      result.push({ item: this.items[index], index, score: pairs[i * 2 + 1] });
    }
    return result;
  }

  /** String offsets to highlight in a result. Call it for visible rows only. */
  positions(query: string, item: T): number[] {
    const line = this.text(item);
    const out = new ArrayBuffer(line.length * 4);
    return Array.from(new Uint32Array(out, 0, check(native().positions(query, line, out))));
  }
}
