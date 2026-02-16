/**
 * POST /api/relay/echo — receives the same JSON that an external Relay consumer would get.
 * Use this to simulate an external service, or call it from another app to receive relay events.
 * Returns 200 and stores the payload so the UI can show "received by external".
 */
import { NextRequest, NextResponse } from "next/server";
import { appendEchoEvent } from "@/lib/tools/relay-store";
import type { RelayEventPayload } from "@/lib/tools/relay-store";

function isRelayPayload(body: unknown): body is RelayEventPayload {
  return (
    typeof body === "object" &&
    body !== null &&
    "type" in body &&
    "timestamp" in body &&
    "input" in body &&
    "resultMeta" in body
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!isRelayPayload(body)) {
      return NextResponse.json(
        { error: "Invalid relay payload: need type, timestamp, input, resultMeta" },
        { status: 400 }
      );
    }
    const { id, receivedAt } = appendEchoEvent(body);
    return NextResponse.json({ received: true, id, receivedAt });
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
}
