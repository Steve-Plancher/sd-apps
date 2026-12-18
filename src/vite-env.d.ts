/// <reference types="vite/client" />

/** Injected at build time by vite.config.ts — see the Versioning section in CLAUDE.md. */
declare const __APP_VERSION__: string
declare const __GIT_SHA__: string
declare const __BUILD_TIME__: string
declare const __UPDATES__: import('./lib/updates').Update[]
