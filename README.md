# NativeScript plugins written in Blood

Two experimental NativeScript plugins whose core is written in [Blood](https://blood-lang.org), with
benchmarks against the JavaScript libraries you would otherwise use.

- `nativescript-blood-markdown`: Markdown to HTML
- `nativescript-blood-fuzzy`: fuzzy search over long lists

![A TypeScript plugin compares every string in the JavaScript engine. The Blood plugin makes one native call that scans a packed list.](docs/diagram.svg)

## Why

V8 has no JIT on iOS, so JavaScript is interpreted there. A TypeScript plugin that wraps a platform
API doesn't notice. A plugin whose work is the algorithm itself, such as parsing or searching, does.

| Median time in the app | Blood | Fastest JS | Other JS |
|---|---|---|---|
| **iOS**: Markdown, 200 KB | **0.73 ms** | marked 44 ms | markdown-it 54 ms |
| **iOS**: search 14,003 paths | **0.41 ms** | uFuzzy 1.9 ms\* | fuzzysort 10 ms, fzf 100 ms |
| **iOS**: search 56,012 paths | **1.8 ms** | uFuzzy 6.5 ms\* | fuzzysort 45 ms, fzf 397 ms |
| **Android**: Markdown, 200 KB | **0.64 ms** | markdown-it 6.9 ms | marked 11 ms |
| **Android**: search 14,003 paths | 0.42 ms | **uFuzzy 0.40 ms**\* | fuzzysort 1.0 ms, fzf 9.3 ms |
| **Android**: search 56,012 paths | 1.8 ms | **uFuzzy 1.5 ms**\* | fuzzysort 4.6 ms, fzf 32 ms |

\* By default uFuzzy allows no gaps inside a word, so it finds nothing for `viewts`. With gaps on it
takes 4.4 ms and 18 ms on iOS, and still finds fewer matches.

Measured on an iOS simulator and an Android emulator on one Apple silicon Mac, not on phones. These
times are from Blood 0.0.21. The binaries here are built with 0.0.23 and perform about the same.
`docs/index.html` has every result.

**Use TypeScript instead** when the plugin wraps platform APIs, when inputs are small, or when it has
to ship now: Blood is early pre-alpha. Short numeric loops can also be faster in JavaScript on
Android, where the JIT compiles them.

## Use

```ts
import { render } from 'nativescript-blood-markdown';
import { FuzzyIndex } from 'nativescript-blood-fuzzy';

const html = render('**Hello**'); // 'gfm' by default, or 'commonmark' or 'document'

const index = new FuzzyIndex(contacts, (c) => c.name);
const matches = index.search('jsmi', 20); // [{ item, index, score }]
const bold = index.positions('jsmi', matches[0].item); // characters to highlight
```

An index is a snapshot: make a new one when the list changes.

## Requirements

- NativeScript runtimes 9.1 or later, for Node-API
- iOS 17.4 or later: set `IPHONEOS_DEPLOYMENT_TARGET = 17.4` in `build.xcconfig`
- Android 9 or later: set `minSdkVersion 28` in `app.gradle`
- arm64 only. 32-bit Android phones and Intel simulators need a JavaScript fallback.

## Run the demo

```sh
cd apps/demo
npm install
ns run ios      # or android
```

The Benchmark tab runs the suite on the device. `vite.config.mts` rewrites `\p{...}` regular
expressions, because V8 on NativeScript iOS has no ICU and marked, fuzzysort, uFuzzy and fzf stop the
app at launch without it. Neither Blood plugin needs that.

## Demo on NativeScript Edge

`apps/edge` is one [NativeScript Edge](https://preview.nativescript.org) project for phones and Macs.
Each device runs Blood the way it can:

| Device | Blood runs as | Markdown, 200 KB | Search, 14,003 paths |
|---|---|---|---|
| iPhone, in NativeScript Preview | WebAssembly in a hidden web view | **2.1 ms**, markdown-it 56 ms | **0.79 ms**, fuzzysort 10.7 ms |
| Android, in NativeScript Preview | WebAssembly in the app's V8 | **1.1 ms**, markdown-it 8.2 ms | **0.82 ms**, fuzzysort 1.1 ms |
| Mac, in the Edge desktop host | the Node-API addon | **0.89 ms**, markdown-it 7.2 ms | **0.48 ms**, fuzzysort 1.1 ms |

Phones can't load new native code into Preview, so there the same Blood source is compiled to
WebAssembly. An app that installs the plugins runs native code instead, as in the first table. These
times include every bridge crossed and the characters to highlight. The phone rows come from a
simulator and an emulator running the Edge test shell, not from Preview on a phone.

To start your own project from this folder:

```sh
cd apps/edge
npx @nativescript/edge-cli live --unified   # creates a project, prints its QR code and opens its IDE
npx @nativescript/edge-cli push             # uploads this app to it
npx @nativescript/edge-cli live --desktop   # runs it in a window on this computer
```

Scan the QR code with NativeScript Preview installed. On an Apple silicon Mac the window loads the
native addon, because it starts inside this repository. Elsewhere on a Mac it uses WebAssembly. The
window is AppKit, so Windows and Linux aren't supported.

`scripts/build-edge.sh` rebuilds the WebAssembly, the Mac addons and `app/generated`. It also needs
Homebrew's `llvm` and `lld`, with `BLOOD_CC=/opt/homebrew/opt/llvm/bin/clang`. In `bench`,
`node check-edge.mjs` checks that WebAssembly and native give identical results.

## Build

You need `blood` 0.0.23, Xcode, the Android NDK, and `nativescript-optimized.aar` from the
`@nativescript/android` package.

```sh
export ANDROID_NDK_HOME=... NS_ANDROID_AAR=...
scripts/build-native.sh packages/nativescript-blood-markdown nsmarkdown BloodMarkdown blood_markdown
scripts/build-native.sh packages/nativescript-blood-fuzzy nsfuzzy BloodFuzzy blood_fuzzy
```

Then `blood test .` in a plugin's `native` folder, and in `bench`: `npm install`, `node check.mjs`
for correctness, and `node node.mjs` for timings. `python3 docs/build.py` rebuilds the results page.

## License

[MIT](LICENSE). The binaries include Blood code and the bench data includes Blood documentation, under
the terms in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).
