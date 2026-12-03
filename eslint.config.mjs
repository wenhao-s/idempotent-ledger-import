// Each custom rule's message names the fix, so an agent can act on it directly.
// Every rule here is proven to fire by tests/lint-rules.test.ts.
import js from "@eslint/js";
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import tseslint from "typescript-eslint";

const DB_DRIVER_MESSAGE =
  "Only src/ledger/repository.ts may talk to Postgres. Add or reuse a function there and import it from '@/ledger/repository' instead.";

const MONEY_MESSAGE =
  "Money is integer yen. Use the Yen type and toYen() from '@/ledger/money' instead of floats.";

const DB_DRIVER = "^(pg|postgres|@supabase/supabase-js)(/.*)?$";

// Dynamic imports and require() bypass no-restricted-imports, so they get a syntax rule.
const DB_DRIVER_SYNTAX = [
  { selector: `ImportExpression[source.value=/${DB_DRIVER.replaceAll("/", "\\/")}/]`, message: DB_DRIVER_MESSAGE },
  {
    selector: `CallExpression[callee.name='require'][arguments.0.value=/${DB_DRIVER.replaceAll("/", "\\/")}/]`,
    message: DB_DRIVER_MESSAGE,
  },
];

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
    ...DB_DRIVER_SYNTAX,
  ],
};

export default tseslint.config(
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts", "tests/fixtures/**", ".guard-proof/**", ".pre-commit-snapshot/**", ".pre-commit-test/**", "docs/**"],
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
      "no-restricted-imports": ["error", { patterns: [{ regex: DB_DRIVER, message: DB_DRIVER_MESSAGE }] }],
      "no-restricted-syntax": ["error", ...DB_DRIVER_SYNTAX],
    },
  },
  {
    // The sanctioned exceptions: the repository itself, plus test and tooling code that sets up databases.
    files: ["src/ledger/repository.ts", "tests/helpers/**", "scripts/**"],
    rules: { "no-restricted-imports": "off", "no-restricted-syntax": "off" },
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
