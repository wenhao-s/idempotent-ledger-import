import type { Yen } from "./money";

export interface LedgerEntry {
  id: number;
  source: string;
  eventId: string;
  amountYen: Yen;
  description: string;
  recordedAt: string;
}

export interface NewLedgerEntry {
  source: string;
  eventId: string;
  amountYen: Yen;
  description: string;
}
