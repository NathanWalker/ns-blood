import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs'; import { marked } from 'marked'; import MarkdownIt from 'markdown-it';
const require = createRequire(import.meta.url); globalThis.__APPLE__ = true;
globalThis.require = (n) => require(new URL(`../packages/nativescript-${n.replace('_','-')}/native/build/${n}.node`, import.meta.url).pathname);
const { render } = await import('../packages/nativescript-blood-markdown/dist/index.js'); const { FuzzyIndex } = await import('../packages/nativescript-blood-fuzzy/dist/index.js');
const docs = JSON.parse(readFileSync('data/markdown.json')); const paths = JSON.parse(readFileSync('data/paths.json'));
const it = new MarkdownIt({ linkify: true });
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const tags = (h) => { const c={}; for (const m of h.matchAll(/<([a-z0-9]+)/g)) c[m[1]]=(c[m[1]]||0)+1; return c; };
for (const [k,s] of Object.entries(docs)) { const b=render(s), m=marked.parse(s), i=it.render(s); console.log(k,'text==marked',text(b)===text(m),'text==markdown-it',text(b)===text(i)); const tb=tags(b),tm=tags(m); console.log('  tag diffs vs marked', JSON.stringify(Object.fromEntries([...new Set([...Object.keys(tb),...Object.keys(tm)])].filter(t=>tb[t]!==tm[t]).map(t=>[t,[tb[t]||0,tm[t]||0]])))); }
console.log('unicode', JSON.stringify(render('héllo 😀 **b**')), 'empty', JSON.stringify(render('')));
const ix = new FuzzyIndex(paths);
for (const q of ['viewts','listview','src test','zzzzqqq']) console.log(q, ix.search(q,3).map(r=>[r.item,r.score,ix.positions(q,r.item).map(p=>r.item[p]).join('')].join(' | ')));
console.log('brute-force', ['main','androidruntime'].map(q => { const sub=(s)=>{let i=0;for(const c of s.toLowerCase()) if(c===q[i]) i++; return i>=q.length;}; return q+' '+ix.search(q,paths.length).length+'=='+paths.filter(sub).length; }).join('  '));
console.log('empty list', new FuzzyIndex([]).search('a').length, 'newline item', new FuzzyIndex(['a\nb','cd']).search('cd')[0].index);
for (let i=0;i<20000;i++) { render(docs.chat); if(i%100===0) new FuzzyIndex(paths); } globalThis.gc?.(); console.log('rss MB after 20k renders + 200 indexes', (process.memoryUsage().rss/1e6).toFixed(0));
