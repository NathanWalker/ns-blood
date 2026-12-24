import { count, paths, runs } from './data';
import type { Engine } from './engine';
import { addonEngine } from './engine/addon';
import type { Found } from './engine/wasm-host';
import { ms, race, verdict } from './race';

class SearchController extends NSObject {
  static ObjCProtocols = [NSTableViewDataSource, NSTableViewDelegate, NSSearchFieldDelegate];
  static ObjCExposedMethods = { race: { returns: interop.types.void, params: [] } };
  static {
    NativeClass(this);
  }
  // AppKit creates the object, so field initialisers would never run: open() sets these.
  declare found: Found[];
  declare onQuery: () => void;
  declare onRace: () => void;

  race() {
    this.onRace();
  }
  controlTextDidChange(_note: NSNotification) {
    this.onQuery();
  }
  numberOfRowsInTableView(_table: NSTableView) {
    return this.found.length;
  }
  tableViewViewForTableColumnRow(table: NSTableView, _column: NSTableColumn, row: number) {
    const cell = (table.makeViewWithIdentifierOwner('path', this) as NSTextField) ?? label('', 13);
    cell.identifier = 'path';
    const { index, positions } = this.found[row];
    const text = NSMutableAttributedString.new();
    for (const run of runs(paths[index], positions)) {
      const attributes = NSMutableDictionary.new();
      attributes.setObjectForKey(run.hit ? NSFont.boldSystemFontOfSize(13) : NSFont.systemFontOfSize(13), NSFontAttributeName);
      attributes.setObjectForKey(run.hit ? NSColor.systemRedColor : NSColor.labelColor, NSForegroundColorAttributeName);
      text.appendAttributedString(NSAttributedString.alloc().initWithStringAttributes(run.text, attributes));
    }
    cell.attributedStringValue = text;
    return cell;
  }
}

function label(text: string, size: number, bold = false): NSTextField {
  const l = NSTextField.labelWithString(text);
  l.font = bold ? NSFont.boldSystemFontOfSize(size) : NSFont.systemFontOfSize(size);
  return l;
}

export async function open() {
  const engine: Engine = addonEngine(paths) ?? (await import('./engine/local')).localEngine(paths);
  console.log(`Blood: ${engine.label}`);

  const win = NSWindow.alloc().initWithContentRectStyleMaskBackingDefer(
    { origin: { x: 0, y: 0 }, size: { width: 720, height: 560 } },
    NSWindowStyleMask.Titled | NSWindowStyleMask.Closable | NSWindowStyleMask.Miniaturizable | NSWindowStyleMask.Resizable,
    NSBackingStoreType.Buffered,
    false,
  );
  win.releasedWhenClosed = false;
  win.title = 'Blood × NativeScript';

  const controller = SearchController.new() as SearchController;
  controller.found = [];
  controller.onQuery = controller.onRace = () => {};
  const field = NSSearchField.new();
  field.placeholderString = `Search ${count} file paths`;
  field.delegate = controller as any;
  field.sendsSearchStringImmediately = true;
  const status = label('', 12);
  status.textColor = NSColor.systemRedColor;

  const table = NSTableView.new();
  const column = NSTableColumn.alloc().initWithIdentifier('path');
  column.width = 660;
  table.addTableColumn(column);
  table.headerView = null as any;
  table.rowHeight = 22;
  table.dataSource = controller as any;
  table.delegate = controller as any;
  const scroll = NSScrollView.new();
  scroll.documentView = table;
  scroll.hasVerticalScroller = true;

  const button = NSButton.buttonWithTitleTargetAction('Race JavaScript', controller, 'race');
  const results = label(`Blood runs here as a ${engine.label}.`, 12);
  results.maximumNumberOfLines = 0;

  const stack = NSStackView.stackViewWithViews(NSArray.arrayWithArray([field, status, scroll, button, results]));
  stack.orientation = NSUserInterfaceLayoutOrientation.Vertical;
  stack.alignment = NSLayoutAttribute.Leading;
  stack.spacing = 10;
  stack.edgeInsets = { top: 16, left: 16, bottom: 16, right: 16 };
  win.contentView = stack;
  for (const v of [field, scroll]) v.widthAnchor.constraintEqualToAnchorConstant(stack.widthAnchor, -32).active = true;

  controller.onQuery = async () => {
    const t = performance.now();
    controller.found = await engine.search(String(field.stringValue), 50);
    status.stringValue = `${ms(performance.now() - t)} · ${engine.label}`;
    table.reloadData();
  };
  controller.onRace = async () => {
    button.enabled = false;
    const lines: string[] = [];
    try {
      await race(engine, (lap) => {
        lines.push(`${lap.title}: ${verdict(lap)}  (Blood ${ms(lap.blood)}, ${lap.library} ${ms(lap.js)})`);
        results.stringValue = lines.join('\n');
        console.log(`RACE ${JSON.stringify(lap)}`);
      });
    } finally {
      button.enabled = true;
    }
  };
  field.stringValue = 'viewts';
  // The first call pays for loading; run it before anything is timed on screen.
  await engine.search('warm up', 1);
  controller.onQuery();
  win.center();
  win.makeKeyAndOrderFront(null);
  // AppKit holds the data source, delegates and target weakly, so this closure keeps the controller alive.
  return () => {
    controller.onQuery = controller.onRace = () => {};
    win.close();
  };
}
