import { Application } from '@nativescript/core';
import { createRoot } from './phone';

// Local builds only: on the edge, NativeScript Preview starts the app and imports app/main.ts.
Application.run({ create: createRoot });
