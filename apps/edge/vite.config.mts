import { defineConfig, mergeConfig } from 'vite';
import { typescriptConfig } from '@nativescript/vite/typescript';

const desktopFlags = { __WINDOWS__: 'false', __LINUX__: 'false', __MACOS__: 'false' };

export default defineConfig(({ mode }) => mergeConfig(typescriptConfig({ mode }), { define: desktopFlags }));
