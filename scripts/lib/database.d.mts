export function assertDisposable(url: string, options?: { requireSuffix?: string }): string;
export function recreateDatabase(url: string, options?: { requireSuffix?: string }): Promise<void>;
export function applyMigrations(url: string, migrationsDir: string): Promise<string[]>;
export function runSqlFile(url: string, file: string): Promise<void>;
