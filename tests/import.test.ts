import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/import/route";
import { closePool } from "@/ledger/repository";
import { closeTestPool, countRows, truncateLedger } from "./helpers/db";
import { cardSettlement, deposit, fee } from "./helpers/mock-events";

function post(body: unknown): Promise<Response> {
  return POST(
    new Request("http://localhost/api/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(truncateLedger);

afterAll(async () => {
  await closePool();
  await closeTestPool();
});

describe("POST /api/import", () => {
  it("records a first delivery and returns 201", async () => {
    const response = await post(deposit);

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.status).toBe("created");
    expect(body.entry).toMatchObject({ source: "mock-bank", eventId: "evt-0001", amountYen: 120000 });
    expect(await countRows("mock-bank", "evt-0001")).toBe(1);
  });

  it("records all three mock transactions; the key is (source, event_id), not event_id alone", async () => {
    const statuses = [];
    for (const event of [deposit, fee, cardSettlement]) {
      statuses.push((await post(event)).status);
    }

    expect(statuses).toEqual([201, 201, 201]);
    expect(await countRows("mock-card", "evt-0001")).toBe(1);
  });

  it("treats a sequential duplicate as a no-op and returns 200 with the stored row", async () => {
    const first = await (await post(deposit)).json();
    const second = await post(deposit);

    expect(second.status).toBe(200);
    const body = await second.json();
    expect(body.status).toBe("duplicate");
    expect(body.entry.id).toBe(first.entry.id);
    expect(await countRows("mock-bank", "evt-0001")).toBe(1);
  });

  it("records 20 concurrent identical deliveries exactly once", async () => {
    const responses = await Promise.all(Array.from({ length: 20 }, () => post(deposit)));
    const statuses = responses.map((r) => r.status).sort();

    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 200)).toHaveLength(19);
    expect(await countRows("mock-bank", "evt-0001")).toBe(1);
  });

  it("returns 409 for the same key with a different amount and keeps the original row", async () => {
    await post(deposit);
    const response = await post({ ...deposit, amount_yen: 125000 });

    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.status).toBe("conflict");
    expect(body.entry.amountYen).toBe(120000);
    expect(body.attempted.amount_yen).toBe(125000);
    expect(await countRows("mock-bank", "evt-0001")).toBe(1);

    const replay = await (await post(deposit)).json();
    expect(replay.entry.amountYen).toBe(120000);
  });

  it("returns 409 when only the description differs and keeps the original row", async () => {
    await post(deposit);
    const response = await post({ ...deposit, description: "Edited on retry" });

    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.status).toBe("conflict");
    expect(body.entry.description).toBe("Fictional customer deposit");
    expect(body.attempted.description).toBe("Edited on retry");
    expect(await countRows("mock-bank", "evt-0001")).toBe(1);
  });

  it.each([
    ["a non-integer amount", { ...deposit, amount_yen: 100.5 }],
    ["an amount above 2^53 - 1", { ...deposit, amount_yen: 2 ** 53 + 1 }],
    ["an amount sent as a string", { ...deposit, amount_yen: "120000" }],
    ["a missing event_id", { source: "mock-bank", amount_yen: 1 }],
    ["an unknown field", { ...deposit, currency: "USD" }],
  ])("rejects %s with 400 and records nothing", async (_label, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    const json = await response.json();
    expect(json.status).toBe("invalid");
    expect(json.issues.length).toBeGreaterThan(0);
    expect(await countRows("mock-bank", "evt-0001")).toBe(0);
  });

  it("rejects a body that is not JSON with 400 and records nothing", async () => {
    const response = await post("{not json");

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ status: "invalid", issues: [{ message: "Body must be JSON." }] });
    expect(await countRows("mock-bank", "evt-0001")).toBe(0);
  });
});
