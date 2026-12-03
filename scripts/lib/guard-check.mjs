// Decides whether a guard's red run is what the guard expects. The expected
// set is every baseline test whose name contains one of the guard's fragments:
// all of them must turn red, and no other test may.
/**
 * @param {{ fragments: string[], baselineNames: string[], failedNames: string[], exitCode: number | null }} run
 */
export function evaluateGuard({ fragments, baselineNames, failedNames, exitCode }) {
  const expected = baselineNames.filter((n) => fragments.some((f) => n.includes(f)));
  const unnamed = fragments.filter((f) => !baselineNames.some((n) => n.includes(f)));
  const missing = expected.filter((n) => !failedNames.includes(n));
  const unexpected = failedNames.filter((n) => !expected.includes(n));
  const ok = exitCode !== 0 && unnamed.length === 0 && expected.length > 0 && missing.length === 0 && unexpected.length === 0;
  return { expected, missing: [...unnamed.map((f) => `fragment names no test: ${f}`), ...missing], unexpected, ok };
}
