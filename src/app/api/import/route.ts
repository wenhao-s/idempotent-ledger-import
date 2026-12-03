import { importEvent } from "@/ledger/import-event";
import { importRequestSchema } from "@/ledger/import-request";

const STATUS_CODE = { created: 201, duplicate: 200, conflict: 409 } as const;

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { status: "invalid", issues: [{ message: "Body must be JSON." }] },
      { status: 400 },
    );
  }

  const parsed = importRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ status: "invalid", issues: parsed.error.issues }, { status: 400 });
  }

  const outcome = await importEvent(parsed.data);
  return Response.json(outcome, { status: STATUS_CODE[outcome.status] });
}
