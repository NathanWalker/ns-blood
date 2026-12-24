declare const __APPLE__: boolean;

export type Dialect = 'document' | 'commonmark' | 'gfm';

interface Addon {
  render(source: string, dialect: number): string | undefined;
}

const dialects: Record<Dialect, number> = { document: 0, commonmark: 1, gfm: 2 };
let addon: Addon | undefined;

function native(): Addon {
  return (addon ??= (globalThis as any).require(__APPLE__ ? 'blood_markdown' : 'system_lib://libblood_markdown.so') as Addon);
}

/** Renders Markdown to HTML. Raw HTML in the source is escaped and script URLs are dropped. */
export function render(source: string, dialect: Dialect = 'gfm'): string {
  const html = native().render(source, dialects[dialect]);
  if (html === undefined) throw new Error('blood-markdown: native render failed');
  return html;
}
