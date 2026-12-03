export function planPush(branch: string | undefined, extraArgs?: string[]): string[];
export function shellSegments(command: string): string[][];
export function checkCommand(command: string, depth?: number): string | null;
export function writesThroughRedirect(command: string): boolean;
export function substitutions(command: string): string[] | null;
export function allowedSubstitution(body: string): boolean;
