import { formatYen } from "@/ledger/money";
import { listEntries } from "@/ledger/repository";

export const dynamic = "force-dynamic";

export default async function Home() {
  const entries = await listEntries();

  return (
    <main>
      <h1>Ledger entries</h1>
      <p className="muted">
        Mock data only. Import with <code>POST /api/import</code>; a repeated event is recorded once.
      </p>
      {entries.length === 0 ? (
        <p>No entries yet. Run <code>npm run db:reset</code> to load the three mock transactions.</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Event ID</th>
                <th className="amount">Amount</th>
                <th>Description</th>
                <th>Recorded at (UTC)</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.source}</td>
                  <td>{entry.eventId}</td>
                  <td className="amount">{formatYen(entry.amountYen)}</td>
                  <td>{entry.description}</td>
                  <td>{entry.recordedAt.replace("T", " ").slice(0, 19)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
