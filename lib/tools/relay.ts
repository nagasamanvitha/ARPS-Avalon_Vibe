/**
 * Relay — real implementation: every solve is relayed to an internal event bus
 * (always), and optionally to RELAY_WEBHOOK_URL (external consumer).
 * Side-effect only; does not modify API response.
 */
import { appendRelayEvent } from "./relay-store";
import type { ARPSResult, SolveInput } from "@/lib/types";

const isDev = typeof process !== "undefined" && process.env.NODE_ENV === "development";

export async function relaySolve(input: SolveInput, result: ARPSResult): Promise<void> {
  const recommendedAction =
    result.rankedActions.find((a) => a.actionId === result.recommendedActionId) ?? result.rankedActions[0];
  const netValueScore =
    recommendedAction != null
      ? recommendedAction.expectedRevenueSaved - recommendedAction.estimatedCost
      : undefined;
  const liabilityExposure = result.authorizationSummary?.liabilityMitigation;
  const policyCheckStatus = result.policyCheck.allowed ? ("allowed" as const) : ("violation" as const);

  const payload = {
    type: "arps.solve.completed",
    timestamp: new Date().toISOString(),
    input: { arr: input.arr, renewalDate: input.renewalDate },
    resultMeta: {
      recommendedActionId: result.recommendedActionId,
      conflictDetected: result.conflictDetected,
      auditSteps: result.auditLog.length,
    },
    netValueScore,
    liabilityExposure,
    policyCheckStatus,
  };

  // 1) Always relay to internal event bus (visible at GET /api/relay/events)
  appendRelayEvent(payload);

  // 2) Real external integration: POST to RELAY_WEBHOOK_URL (your server, webhook.site, Zapier, etc.)
  const webhookUrl = typeof process !== "undefined" ? process.env.RELAY_WEBHOOK_URL : undefined;
  if (webhookUrl) {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (isDev) console.log("[Relay] POST to external →", webhookUrl, res?.status ?? "fail", payload);
  }

  // 3) In dev with no webhook: also POST to our echo (simulates external consumer so you see the real flow)
  if (isDev && !webhookUrl) {
    const base =
      (typeof process !== "undefined" && process.env.NEXT_PUBLIC_APP_URL) ||
      (typeof process !== "undefined" && process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : null) ||
      `http://localhost:${typeof process !== "undefined" ? process.env.PORT || 3000 : 3000}`;
    const echoUrl = `${base}/api/relay/echo`;
    await fetch(echoUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {});
    if (isDev) console.log("[Relay] POST to echo (simulated external) →", echoUrl, payload);
  }
}
