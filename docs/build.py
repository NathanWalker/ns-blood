"""Fills docs/template.html from bench/data and writes docs/index.html and docs/diagram.svg."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent

def box(x, y, w, h, lines, hot=False, dash=False):
    style = 'fill="#b3122b"' if hot else 'fill="none" stroke="currentColor" stroke-width="1.5"' + (' stroke-dasharray="4 4"' if dash else '')
    ink = '#fff' if hot else 'currentColor'
    top = y + h / 2 - (len(lines) - 1) * 9 + 5
    text = ''.join(f'<text x="{x+w/2}" y="{top+i*18}" text-anchor="middle" fill="{ink}" font-weight="{400 if i else 700}">{l}</text>' for i, l in enumerate(lines))
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" {style}/>{text}'

def arrow(d, mid): return f'<path d="{d}" fill="none" stroke="currentColor" stroke-width="1.8" marker-end="url(#{mid})"/>'
def label(x, y, s, anchor='middle'): return f'<text x="{x}" y="{y}" text-anchor="{anchor}" fill="currentColor">{s}</text>'

def frame(mid, body, end=290):
    head = f'<defs><marker id="{mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>'
    lanes = label(80, 20, 'JavaScript') + label(285, 20, 'Native code') + f'<path d="M190 8V{end}" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 5" opacity=".6"/>'
    return head + f'<g font-family="Schibsted Grotesk, system-ui, sans-serif" font-size="13">{lanes}{body}</g>'

def panels(ms):
    a = (box(8, 36, 150, 44, ['Keystroke', 'viewts']) + arrow('M83 80V112', 'ah') +
         box(8, 114, 150, 84, ['Compare with', '14,003 strings,', 'one by one'], hot=True) + arrow('M158 134C184 134 184 180 160 180', 'ah') +
         arrow('M83 198V234', 'ah') + box(8, 236, 150, 44, ['50 results', f'{ms["fuzzysort"]:.1f} ms (fuzzysort)']) +
         box(214, 114, 138, 84, ['Not involved', 'in the search'], dash=True))
    b = (box(8, 36, 150, 44, ['Keystroke', 'viewts']) + arrow('M158 58H283V112', 'bh') + label(222, 50, 'one call') +
         box(214, 114, 138, 66, ['Blood scans', 'compiled code'], hot=True) + arrow('M283 180V206H160', 'bh') + label(222, 200, '50 pairs') +
         box(8, 184, 150, 44, ['50 results', f'{ms["blood"]:.2f} ms']) +
         box(8, 250, 344, 36, ['List packed once in memory that JavaScript owns']) + arrow('M325 250V182', 'bh') + label(320, 236, 'reads', 'end'))
    return frame('ah', a), frame('bh', b, end=246)

def load(name):
    rows = [json.loads(l) for l in (root / 'bench/data' / name).read_text().splitlines()]
    order = ['blood', 'ufuzzy', 'ufuzzy-gaps', 'fuzzysort', 'fzf']
    md = [{k: r[k] for k in ('blood', 'marked', 'markdown-it')} for r in rows if r['suite'] == 'markdown']
    fz = []
    for n in sorted({r['items'] for r in rows if r['suite'] == 'fuzzy'}):
        by = {r['engine']: r['mean'] for r in rows if r.get('items') == n}
        fz.append({k: by[k] for k in order})
    return {'md': md, 'fz': fz}

data = {'ios': load('ios.jsonl'), 'android': load('android.jsonl')}
a, b = panels(data['ios']['fz'][0])
svg = lambda inner, aria: f'<svg viewBox="0 0 360 294" role="img" aria-label="{aria}">{inner}</svg>'
page = (root / 'docs/template.html').read_text()
page = page.replace('@@A@@', svg(a, 'TypeScript plugin: the JavaScript engine compares the query with 14,003 strings one by one')).replace('@@B@@', svg(b, 'Blood plugin: one native call scans a packed list and returns 50 results')).replace('@@D@@', json.dumps(data))
(root / 'docs/index.html').write_text(page)
(root / 'docs/diagram.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 350" color="#1c0a0e"><rect width="800" height="350" fill="#fff"/><g font-family="system-ui, sans-serif" font-size="17" font-weight="700"><text x="28" y="32">TypeScript plugin</text><text x="428" y="32">Blood plugin</text></g><g transform="translate(20 48)">{a}</g><g transform="translate(420 48)">{b}</g></svg>\n')
