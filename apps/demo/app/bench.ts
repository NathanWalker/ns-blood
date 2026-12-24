import { FuzzyIndex } from 'nativescript-blood-fuzzy';
import { render } from 'nativescript-blood-markdown';
import uFuzzy from '@leeoniya/ufuzzy';
import fuzzysort from 'fuzzysort';
import { Fzf } from 'fzf';
import MarkdownIt from 'markdown-it';
import { marked } from 'marked';
import docs from '../../../bench/data/markdown.json';
import { fuzzySuite, markdownSuite } from '../../../bench/suite.mjs';

const libs = { marked, MarkdownIt, fuzzysort, uFuzzy, Fzf };

/** Runs the shared suite one row per tick so the UI stays alive, logging each row as JSON. */
export function runBench(paths: string[], onRow: (row: any) => void, done: () => void) {
  const suites = [() => markdownSuite(docs, render, libs), () => fuzzySuite(paths, FuzzyIndex, libs)];
  let rows: Generator<any> | undefined;
  const step = () => {
    try {
      rows ??= suites.shift()?.();
      if (!rows) {
        console.log('NSBENCH ' + JSON.stringify({ suite: 'done' }));
        return done();
      }
      const next = rows.next();
      if (next.done) rows = undefined;
      else {
        console.log('NSBENCH ' + JSON.stringify(next.value));
        onRow(next.value);
      }
    } catch (e) {
      console.log('NSBENCH ' + JSON.stringify({ suite: 'error', error: String(e) }));
      rows = undefined;
    }
    setTimeout(step, 30);
  };
  step();
}
