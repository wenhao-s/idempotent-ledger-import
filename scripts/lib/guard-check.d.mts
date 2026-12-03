export function evaluateGuard(run: {
  fragments: string[];
  baselineNames: string[];
  failedNames: string[];
  exitCode: number | null;
}): { expected: string[]; missing: string[]; unexpected: string[]; ok: boolean };
