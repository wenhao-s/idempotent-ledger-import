import type { ImportRequest } from "./import-request";
import { findByKey, insertIfAbsent } from "./repository";
import type { LedgerEntry } from "./types";

export type ImportOutcome =
  | { status: "created"; entry: LedgerEntry }
  | { status: "duplicate"; entry: LedgerEntry }
  | { status: "conflict"; entry: LedgerEntry; attempted: ImportRequest };

/**
 * Insert first, then read back and compare. There is deliberately no
 * "check, then insert": two concurrent requests would both pass the check.
 */
export async function importEvent(request: ImportRequest): Promise<ImportOutcome> {
  const created = await insertIfAbsent({
    source: request.source,
    eventId: request.event_id,
    amountYen: request.amount_yen,
    description: request.description,
  });
  if (created) {
    return { status: "created", entry: created };
  }

  const existing = await findByKey(request.source, request.event_id);
  if (!existing) {
    throw new Error(`Insert for ${request.source}/${request.event_id} was skipped but no row exists.`);
  }
  const samePayload =
    existing.amountYen === request.amount_yen && existing.description === request.description;
  return samePayload
    ? { status: "duplicate", entry: existing }
    : { status: "conflict", entry: existing, attempted: request };
}
