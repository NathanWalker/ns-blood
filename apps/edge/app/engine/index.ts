import type { Found } from './wasm-host';

/** The same Blood source behind every one of these; only the way in differs. */
export interface Engine {
  /** How Blood is running here, for the screen. */
  label: string;
  search(query: string, limit: number): Found[] | Promise<Found[]>;
  render(source: string): string | Promise<string>;
}

export const joinLines = (list: string[]) => list.map((s) => s.replace(/\n/g, ' ') + '\n').join('');
