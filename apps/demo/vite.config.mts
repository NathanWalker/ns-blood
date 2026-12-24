import { typescriptConfig } from '@nativescript/vite/typescript';
import { tokenizer, tokTypes } from 'acorn';
import rewrite from 'regexpu-core';
import { defineConfig, mergeConfig, type Plugin } from 'vite';

/**
 * V8 on NativeScript iOS is built without ICU, so a regex literal using \p{...} is a syntax
 * error that stops the whole bundle. This spells those classes out as character ranges.
 */
function expandUnicodeRegex(): Plugin {
  const property = /\\p\{/i;
  return {
    name: 'expand-unicode-regex',
    transform(code, id) {
      if (!id.includes('node_modules') || !/\.m?js($|\?)/.test(id) || !property.test(code)) return null;
      const edits: [number, number, string][] = [];
      for (const t of tokenizer(code, { ecmaVersion: 'latest', sourceType: 'module' })) {
        if (t.type !== tokTypes.regexp) continue;
        const { pattern, flags } = t.value as unknown as { pattern: string; flags: string };
        if (property.test(pattern)) edits.push([t.start, t.end, `/${rewrite(pattern, flags, { unicodePropertyEscapes: 'transform' })}/${flags}`]);
      }
      let out = code;
      for (const [from, to, text] of edits.reverse()) out = out.slice(0, from) + text + out.slice(to);
      return { code: out, map: null };
    },
  };
}

export default defineConfig(({ mode }) =>
  mergeConfig(typescriptConfig({ mode }), {
    plugins: [expandUnicodeRegex()],
    server: { fs: { allow: ['../..'] } },
  }),
);
