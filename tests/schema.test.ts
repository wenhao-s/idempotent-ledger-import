// The database must hold its invariants even if a future writer bypasses the API.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeTestPool, testPool, truncateLedger } from "./helpers/db";

const insert = "insert into ledger_entries (source, event_id, amount_yen) values ($1, $2, $3)";

beforeEach(truncateLedger);
afterAll(closeTestPool);

describe("ledger_entries constraints", () => {
  it("rejects a second row with the same (source, event_id)", async () => {
    await testPool().query(insert, ["mock-bank", "evt-0001", "1"]);

    await expect(testPool().query(insert, ["mock-bank", "evt-0001", "1"])).rejects.toMatchObject({
      code: "23505",
    });
  });

  it("rejects an amount outside the JS safe-integer range", async () => {
    await expect(
      testPool().query(insert, ["mock-bank", "evt-0001", "9007199254740993"]),
    ).rejects.toMatchObject({ code: "23514" });
  });
});
