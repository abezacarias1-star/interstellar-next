// No-op stub for the `server-only` package so unit tests can import modules
// guarded by `import "server-only"` (e.g. lib/*.server.ts). The real package
// throws at import time outside an RSC bundle; under test we only exercise the
// pure helpers in those modules, so a no-op is the correct substitute.
// Wired up via the `server-only` resolve alias in vitest.config.ts.
export {};
