import { test } from "node:test";

/**
 * Load every entry. One that throws while loading is registered as a failing
 * node:test named `<relative path> loads`, so it is a counted `not ok` in the
 * TAP output (and in `# fail`) rather than only a stderr line, and the entries
 * after it still load. Exit code 1 is kept.
 *
 * This lives apart from test-extension.mjs because that runner is still
 * evaluating (top-level await) while the script tests load, so a test that
 * imported the runner would wait on it forever.
 *
 * @param {{
 *   entries: string[],
 *   relativeOf: (entry: string) => string,
 *   load: (entry: string) => Promise<unknown>,
 *   register?: (name: string, error: unknown) => void
 * }} options register is overridden only by tests
 * @returns {Promise<string[]>} the relative paths that failed to load
 */
export async function loadTestEntries({ entries, relativeOf, load, register = registerLoadFailure }) {
  const failedToLoad = [];
  for (const entry of entries) {
    const relative = relativeOf(entry);
    try {
      await load(entry);
    } catch (error) {
      failedToLoad.push(relative);
      process.exitCode = 1;
      console.error(`Extension test entry failed to load: ${relative}`);
      console.error(error);
      register(`${relative} loads`, error);
    }
  }
  return failedToLoad;
}

function registerLoadFailure(name, error) {
  test(name, () => { throw error; });
}
