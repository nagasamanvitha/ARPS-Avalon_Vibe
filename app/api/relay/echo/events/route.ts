/**
 * GET /api/relay/echo/events — returns events received at POST /api/relay/echo (external consumer).
 */
import { NextResponse } from "next/server";
import { getEchoEvents } from "@/lib/tools/relay-store";

export async function GET() {
  const events = getEchoEvents(20);
  return NextResponse.json({ events, count: events.length });
}
