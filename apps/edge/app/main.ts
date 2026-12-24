/** Phones return a root view. A Mac opens its own window and returns the function that closes it. */
export default async function main() {
  if (typeof process !== 'undefined' && process.versions?.node) {
    if (process.platform !== 'darwin') throw new Error('The desktop window is AppKit, so it needs a Mac. Phones run this project in NativeScript Preview.');
    return (await import('./mac')).open();
  }
  return (await import('./phone')).createRoot();
}
