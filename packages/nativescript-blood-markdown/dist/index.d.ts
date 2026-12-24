export type Dialect = 'document' | 'commonmark' | 'gfm';
/** Renders Markdown to HTML. Raw HTML in the source is escaped and script URLs are dropped. */
export declare function render(source: string, dialect?: Dialect): string;
