export interface FuzzyMatch<T> {
    item: T;
    index: number;
    score: number;
}
/**
 * A searchable list. The text is packed once into an ArrayBuffer that JS owns, so a search is
 * one native call however long the list is, and the index is garbage collected like any object.
 */
export declare class FuzzyIndex<T = string> {
    private readonly items;
    private readonly text;
    private readonly packed;
    private out;
    constructor(items: readonly T[], text?: (item: T) => string);
    /** Best matches first. Every word of the query must match; upper case makes a word case-sensitive. */
    search(query: string, limit?: number): FuzzyMatch<T>[];
    /** String offsets to highlight in a result. Call it for visible rows only. */
    positions(query: string, item: T): number[];
}
