let addon;
function native() {
    return (addon ??= globalThis.require(__APPLE__ ? 'blood_fuzzy' : 'system_lib://libblood_fuzzy.so'));
}
function check(value) {
    if (value === undefined)
        throw new Error('blood-fuzzy: native call failed');
    return value;
}
/**
 * A searchable list. The text is packed once into an ArrayBuffer that JS owns, so a search is
 * one native call however long the list is, and the index is garbage collected like any object.
 */
export class FuzzyIndex {
    items;
    text;
    packed;
    out = new ArrayBuffer(0);
    constructor(items, text = String) {
        this.items = items;
        this.text = text;
        let lines = '';
        for (const item of items)
            lines += text(item).replace(/\n/g, ' ') + '\n';
        this.packed = check(native().pack(lines, items.length));
    }
    /** Best matches first. Every word of the query must match; upper case makes a word case-sensitive. */
    search(query, limit = 50) {
        if (this.out.byteLength !== limit * 8)
            this.out = new ArrayBuffer(limit * 8);
        const n = check(native().rank(query, this.packed, this.items.length, this.out));
        const pairs = new Uint32Array(this.out);
        const result = [];
        for (let i = 0; i < n; i++) {
            const index = pairs[i * 2];
            result.push({ item: this.items[index], index, score: pairs[i * 2 + 1] });
        }
        return result;
    }
    /** String offsets to highlight in a result. Call it for visible rows only. */
    positions(query, item) {
        const line = this.text(item);
        const out = new ArrayBuffer(line.length * 4);
        return Array.from(new Uint32Array(out, 0, check(native().positions(query, line, out))));
    }
}
