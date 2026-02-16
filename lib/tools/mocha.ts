/**
 * Mocha — validate result shape (consistency check).
 * Side-effect only; does not modify or reject the API response.
 */
import type { ARPSResult } from "@/lib/types";

const isDev = typeof process !== "undefined" && process.env.NODE_ENV === "development";

export async function mochaValidateResult(result: ARPSResult): Promise<void> {
  const ok =
    result.causalRisk != null &&
    Array.isArray(result.rankedActions) &&
    typeof result.recommendedActionId === "string" &&
    result.policyCheck != null &&
    Array.isArray(result.auditLog);
  const payload = { tool: "mocha", valid: ok, at: new Date().toISOString() };
  const url = typeof process !== "undefined" ? process.env.MOCHA_VALIDATION_WEBHOOK : undefined;
  if (url) {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {});
    if (isDev) console.log("[Mocha] POST sent →", url, payload);
  } else if (isDev) {
    console.log("[Mocha] (no MOCHA_VALIDATION_WEBHOOK) payload that would be sent:", JSON.stringify(payload, null, 2));
  }
}
