const dialects = { document: 0, commonmark: 1, gfm: 2 };
let addon;
function native() {
    return (addon ??= globalThis.require(__APPLE__ ? 'blood_markdown' : 'system_lib://libblood_markdown.so'));
}
/** Renders Markdown to HTML. Raw HTML in the source is escaped and script URLs are dropped. */
export function render(source, dialect = 'gfm') {
    const html = native().render(source, dialects[dialect]);
    if (html === undefined)
        throw new Error('blood-markdown: native render failed');
    return html;
}
