// Each custom rule's message names the fix, so an agent can act on it directly.
// Every rule here is proven to fire by tests/lint-rules.test.ts.
import js from "@eslint/js";
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import tseslint from "typescript-eslint";

const DB_DRIVER_MESSAGE =
  "Only src/ledger/repository.ts may talk to Postgres. Add or reuse a function there and import it from '@/ledger/repository' instead.";

const MONEY_MESSAGE =
  "Money is integer yen. Use the Yen type and toYen() from '@/ledger/money' instead of floats.";

export const ledgerRules = {
  "no-restricted-globals": ["error", { name: "parseFloat", message: MONEY_MESSAGE }],
  "no-restricted-properties": [
    "error",
    { object: "Number", property: "parseFloat", message: MONEY_MESSAGE },
    { property: "toFixed", message: `${MONEY_MESSAGE} Format for display with formatYen().` },
  ],
  "no-restricted-syntax": [
    "error",
    {
      selector: "Literal[raw=/^[0-9_]*\\.[0-9]/]",
      message: `${MONEY_MESSAGE} Decimal literals are not allowed in ledger code.`,
    },
  ],
};

export default tseslint.config(
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts", "tests/fixtures/**", ".guard-proof/**", "docs/**"],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  comments.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      // An exception must say why, on the line it applies to.
      "@eslint-community/eslint-comments/require-description": ["error", { ignore: [] }],
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
    },
  },
  {
    files: ["**/*.{js,mjs,ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "pg", message: DB_DRIVER_MESSAGE },
            { name: "postgres", message: DB_DRIVER_MESSAGE },
            { name: "@supabase/supabase-js", message: DB_DRIVER_MESSAGE },
          ],
        },
      ],
    },
  },
  {
    // The sanctioned exceptions: the repository itself, plus test and tooling code that sets up databases.
    files: ["src/ledger/repository.ts", "tests/helpers/**", "scripts/**"],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["src/ledger/**/*.ts", "src/app/**/*.{ts,tsx}"],
    rules: ledgerRules,
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { process: "readonly", console: "readonly", URL: "readonly" } },
  },
);
