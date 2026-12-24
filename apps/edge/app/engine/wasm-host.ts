export interface Found {
  index: number;
  positions: number[];
}

export interface BloodHost {
  load(lines: string, count: number): void;
  search(query: string, limit: number): Found[];
  render(source: string): string;
}

/**
 * Runs the Blood modules in whichever engine calls it. iOS sends this function's source text to a
 * web view, so it can't use anything declared outside its own body.
 */
export function createHost(fuzzyBase64: string, markdownBase64: string): BloodHost {
  const encode = (s: string) => {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(s);
    const b = unescape(encodeURIComponent(s));
    const out = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  };
  const decode = (b: Uint8Array) => {
    if (typeof TextDecoder === 'function') return new TextDecoder().decode(b);
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192) as any);
    return decodeURIComponent(escape(s));
  };
  const start = (base64: string) => {
    const text = atob(base64);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    const e = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as any;
    e.__wasm_call_ctors();
    return e;
  };
  const alloc = (e: any, size: number): number => {
    const p = e.blood_alloc(size, 16) >>> 0;
    if (!p) throw new Error('Blood is out of memory');
    return p;
  };
  const put = (e: any, bytes: Uint8Array): number => {
    const p = alloc(e, bytes.length + 1);
    new Uint8Array(e.memory.buffer, p, bytes.length).set(bytes);
    return p;
  };

  const fuzzy = start(fuzzyBase64);
  const markdown = start(markdownBase64);
  let list: string[] = [];
  let text = 0;
  let textLength = 0;
  let starts = 0;

  return {
    load(lines, count) {
      if (text) {
        fuzzy.blood_free(text, textLength + 1);
        fuzzy.blood_free(starts, (list.length + 1) * 4);
      }
      list = lines.split('\n').slice(0, count);
      const bytes = encode(lines);
      textLength = bytes.length;
      text = put(fuzzy, bytes);
      starts = alloc(fuzzy, (count + 1) * 4);
      fuzzy.nsfz_index(starts, count + 1, text, textLength);
    },
    search(query, limit) {
      const q = encode(query);
      const qp = put(fuzzy, q);
      const out = alloc(fuzzy, limit * 8);
      const n = fuzzy.nsfz_rank(qp, q.length, starts, list.length + 1, text, textLength, out, limit * 2) - 1;
      const pairs = new Uint32Array(fuzzy.memory.buffer, out, n * 2).slice();
      fuzzy.blood_free(out, limit * 8);
      const found: Found[] = [];
      for (let i = 0; i < n; i++) {
        const line = encode(list[pairs[i * 2]]);
        const lp = put(fuzzy, line);
        const op = alloc(fuzzy, line.length * 4 + 4);
        const hits = fuzzy.nsfz_positions(qp, q.length, lp, line.length, op, line.length) - 1;
        found.push({ index: pairs[i * 2], positions: Array.from(new Uint32Array(fuzzy.memory.buffer, op, hits)) });
        fuzzy.blood_free(op, line.length * 4 + 4);
        fuzzy.blood_free(lp, line.length + 1);
      }
      fuzzy.blood_free(qp, q.length + 1);
      return found;
    },
    render(source) {
      const s = encode(source);
      const sp = put(markdown, s);
      let size = s.length * 2 + 256;
      let out = alloc(markdown, size);
      let n = markdown.nsmd_html(sp, s.length, 2, out, size) - 1;
      if (n > size) {
        markdown.blood_free(out, size);
        size = n;
        out = alloc(markdown, size);
        n = markdown.nsmd_html(sp, s.length, 2, out, size) - 1;
      }
      const html = decode(new Uint8Array(markdown.memory.buffer, out, n));
      markdown.blood_free(out, size);
      markdown.blood_free(sp, s.length + 1);
      return html;
    },
  };
}
