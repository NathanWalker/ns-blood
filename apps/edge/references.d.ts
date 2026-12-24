/// <reference types="@nativescript/macos-node-api" />
/// <reference path="./node_modules/@nativescript/types/index.d.ts" />
/// <reference types="node" />

declare const __APPLE__: boolean;
declare const __ANDROID__: boolean;
declare module '*/js-libraries' {
  export const MarkdownIt: any;
  export const fuzzysort: any;
}
