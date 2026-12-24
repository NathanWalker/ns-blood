import fuzzy from '../generated/fuzzy-wasm';
import markdown from '../generated/markdown-wasm';
import { type Engine, joinLines } from './index';
import { createHost } from './wasm-host';

/**
 * NativeScript's iOS engine has no WebAssembly, and an app may not load new native code. WebKit
 * compiles WebAssembly in its own process, so a web view hosts the Blood modules and draws nothing.
 * It has to be in the window: iOS suspends the page of a web view that isn't.
 */
export async function webViewEngine(list: string[], attach: (view: UIView) => void): Promise<Engine> {
  const web = WKWebView.alloc().initWithFrameConfiguration(CGRectMake(0, 0, 1, 1), WKWebViewConfiguration.new());
  web.userInteractionEnabled = false;
  web.accessibilityElementsHidden = true;
  web.alpha = 0.02;
  attach(web);
  const run = (script: string) =>
    new Promise<any>((resolve, reject) =>
      web.evaluateJavaScriptCompletionHandler(script, (value, error) => (error ? reject(new Error(String(error.userInfo.objectForKey('WKJavaScriptExceptionMessage') ?? error.localizedDescription))) : resolve(value))),
    );
  const call = (method: string, ...args: unknown[]) => run(`blood.${method}(${args.map((a) => JSON.stringify(a)).join(',')})`);
  await run(`globalThis.blood = (${createHost.toString()})('${fuzzy}', '${markdown}'); 0`);
  await run(`blood.load(${JSON.stringify(joinLines(list))}, ${list.length}); 0`);
  return {
    label: 'WebAssembly in WebKit',
    search: async (query, limit) => JSON.parse(await run(`JSON.stringify(blood.search(${JSON.stringify(query)}, ${limit}))`)),
    render: (source) => call('render', source),
  };
}
