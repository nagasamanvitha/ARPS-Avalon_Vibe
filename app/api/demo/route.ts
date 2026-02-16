/**
 * POST /api/demo — returns demo result and runs tools (Relay, Creo, etc.)
 * so the demo is also relayed to the event bus. No API key needed.
 */
import { NextResponse } from "next/server";
import { DEMO_INPUT, DEMO_RESULT } from "@/lib/demo-result";
import { notifyTools } from "@/lib/tools";

export async function POST() {
  const result = DEMO_RESULT;
  notifyTools(DEMO_INPUT, result);
  return NextResponse.json(result);
}
