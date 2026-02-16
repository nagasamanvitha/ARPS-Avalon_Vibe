/**
 * GET /api/relay/events — returns the last N events from the Relay event bus.
 * This is the real Relay implementation: every solve is stored here.
 */
import { NextResponse } from "next/server";
import { getRelayEvents } from "@/lib/tools/relay-store";

export async function GET() {
  const limit = 50;
  const events = getRelayEvents(limit);
  return NextResponse.json({ events, count: events.length });
}
