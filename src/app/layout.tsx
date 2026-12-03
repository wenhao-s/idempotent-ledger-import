import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Idempotent ledger import",
  description: "Mock ledger events, recorded exactly once.",
};

const styles = `
  :root { color-scheme: light dark; --fg: #1d1d1f; --bg: #fafafa; --muted: #6b6b70; --line: #dcdce0; }
  @media (prefers-color-scheme: dark) { :root { --fg: #ececf0; --bg: #161618; --muted: #9a9aa2; --line: #34343a; } }
  body { margin: 0; font: 15px/1.5 system-ui, sans-serif; color: var(--fg); background: var(--bg); }
  main { max-width: 52rem; margin: 0 auto; padding: 2rem 1rem; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: .5rem .5rem; border-bottom: 1px solid var(--line); }
  td.amount, th.amount { text-align: right; }
  p.muted { color: var(--muted); }
  .scroll { overflow-x: auto; }
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style>{styles}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
