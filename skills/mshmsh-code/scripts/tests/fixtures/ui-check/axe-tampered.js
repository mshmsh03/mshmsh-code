// Test file for ui-check.mjs: not the real axe-core. Its SHA-256 doesn't match the pinned one,
// so ui-check must refuse to run it. If it ran, the report would claim axe and find nothing.
window.axe = { version: "4.14.1", run: async () => ({ violations: [] }) };
