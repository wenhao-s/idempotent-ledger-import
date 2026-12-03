// Proves each custom lint rule fires on the mistake it exists for, on the exact
// line, so removing one entry from eslint.config.mjs turns a test red.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

async function lintFixtureAs(fixture: string, pretendPath: string) {
  const eslint = new ESLint({ cwd: root });
  const code = await readFile(path.join(root, "tests/fixtures/lint", fixture), "utf8");
  const [result] = await eslint.lintText(code, { filePath: path.join(root, pretendPath) });
  return (result?.messages ?? []).map((m) => ({ rule: m.ruleId, line: m.line, message: m.message }));
}

const ROUTE = "src/app/api/import/bad.ts";
const LEDGER = "src/ledger/fees.ts";

describe("custom lint rules", () => {
  it.each([
    ["imports-db-driver.ts", "no-restricted-imports", 2],
    ["imports-postgres.ts", "no-restricted-imports", 2],
    ["imports-supabase.ts", "no-restricted-imports", 2],
    ["imports-pg-subpath.ts", "no-restricted-imports", 2],
    ["dynamic-import-db-driver.ts", "no-restricted-syntax", 3],
    ["require-db-driver.ts", "no-restricted-syntax", 3],
  ])("blocks the DB driver outside the repository (%s) and names the fix", async (fixture, rule, line) => {
    const messages = await lintFixtureAs(fixture, ROUTE);

    expect(messages).toContainEqual({
      rule,
      line,
      message: expect.stringContaining("import it from '@/ledger/repository' instead"),
    });
  });

  it("allows the DB driver inside the repository module", async () => {
    const messages = await lintFixtureAs("imports-db-driver.ts", "src/ledger/repository.ts");

    expect(messages.filter((m) => m.rule === "no-restricted-imports")).toEqual([]);
  });

  it("bans each float pattern in ledger code, one finding per pattern", async () => {
    const messages = await lintFixtureAs("float-money.ts", LEDGER);
    const found = messages.map((m) => ({ rule: m.rule, line: m.line }));

    expect(found).toEqual(
      expect.arrayContaining([
        { rule: "no-restricted-globals", line: 3 },
        { rule: "no-restricted-properties", line: 4 },
        { rule: "no-restricted-properties", line: 5 },
        { rule: "no-restricted-syntax", line: 5 },
      ]),
    );
    expect(messages.filter((m) => m.rule === "no-restricted-properties").map((m) => m.message)).toEqual([
      expect.stringContaining("toYen() from '@/ledger/money'"),
      expect.stringContaining("formatYen()"),
    ]);
    expect(messages.every((m) => m.message.includes("toYen() from '@/ledger/money'"))).toBe(true);
  });

  it("requires a reason on every eslint-disable comment", async () => {
    const messages = await lintFixtureAs("undocumented-disable.ts", LEDGER);

    expect(messages).toContainEqual(
      expect.objectContaining({ rule: "@eslint-community/eslint-comments/require-description", line: 2 }),
    );
  });

  it("forbids a file-wide disable of every rule", async () => {
    const messages = await lintFixtureAs("unlimited-disable.ts", LEDGER);

    expect(messages).toContainEqual(
      expect.objectContaining({ rule: "@eslint-community/eslint-comments/no-unlimited-disable", line: 1 }),
    );
  });

  it("reports a disable comment that no longer suppresses anything as an error", async () => {
    const messages = await lintFixtureAs("unused-disable.ts", LEDGER);

    expect(messages).toContainEqual(expect.objectContaining({ rule: null, line: 2, message: expect.stringContaining("Unused eslint-disable directive") }));
  });
});
