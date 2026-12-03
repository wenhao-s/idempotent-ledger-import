// Proves each custom lint rule fires on the mistake it exists for.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

async function lintFixtureAs(fixture: string, pretendPath: string) {
  const eslint = new ESLint({ cwd: root });
  const code = await readFile(path.join(root, "tests/fixtures/lint", fixture), "utf8");
  const [result] = await eslint.lintText(code, { filePath: path.join(root, pretendPath) });
  return (result?.messages ?? []).map((m) => ({ rule: m.ruleId, message: m.message }));
}

describe("custom lint rules", () => {
  it("blocks the DB driver outside the repository and names the fix", async () => {
    const messages = await lintFixtureAs("imports-db-driver.ts", "src/app/api/import/bad.ts");

    expect(messages).toContainEqual({
      rule: "no-restricted-imports",
      message: expect.stringContaining("import it from '@/ledger/repository' instead"),
    });
  });

  it("allows the DB driver inside the repository module", async () => {
    const messages = await lintFixtureAs("imports-db-driver.ts", "src/ledger/repository.ts");

    expect(messages.filter((m) => m.rule === "no-restricted-imports")).toEqual([]);
  });

  it("bans parseFloat, Number.parseFloat, toFixed and decimal literals in ledger code", async () => {
    const messages = await lintFixtureAs("float-money.ts", "src/ledger/fees.ts");
    const rules = messages.map((m) => m.rule);

    expect(rules).toContain("no-restricted-globals");
    expect(rules).toContain("no-restricted-properties");
    expect(rules).toContain("no-restricted-syntax");
    expect(messages.every((m) => m.message.includes("toYen() from '@/ledger/money'"))).toBe(true);
  });

  it("requires a reason on every eslint-disable comment", async () => {
    const messages = await lintFixtureAs("undocumented-disable.ts", "src/ledger/fees.ts");

    expect(messages.map((m) => m.rule)).toContain("@eslint-community/eslint-comments/require-description");
  });
});
