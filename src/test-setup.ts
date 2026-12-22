// Global setup for unit tests (runs before every spec file).
// The DOM environment (happy-dom) doesn't implement some browser APIs; stub them here
// so specs stay clean. The app (and TestBed) run zoneless, so no zone.js patches apply.

window.scrollTo = (() => {}) as typeof window.scrollTo;
