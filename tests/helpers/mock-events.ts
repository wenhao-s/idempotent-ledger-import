// The three fictional transactions from docs/acceptance.md.
export const deposit = {
  source: "mock-bank",
  event_id: "evt-0001",
  amount_yen: 120000,
  description: "Fictional customer deposit",
};

export const fee = {
  source: "mock-bank",
  event_id: "evt-0002",
  amount_yen: -3300,
  description: "Fictional transfer fee",
};

export const cardSettlement = {
  source: "mock-card",
  event_id: "evt-0001",
  amount_yen: 45800,
  description: "Fictional card settlement",
};
