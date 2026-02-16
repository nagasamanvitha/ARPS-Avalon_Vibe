/**
 * Dyad — sync result to paired channel (e.g. mirror for audit).
 * Side-effect only; does not modify API response.
 */
import type { ARPSResult, SolveInput } from "@/lib/types";

const isDev = typeof process !== "undefined" && process.env.NODE_ENV === "development";

export async function dyadSync(input: SolveInput, result: ARPSResult): Promise<void> {
  const sync = {
    tool: "dyad",
    at: new Date().toISOString(),
    inputSummary: { arr: input.arr, renewalDate: input.renewalDate },
    resultSummary: {
      recommendedActionId: result.recommendedActionId,
      conflictDetected: result.conflictDetected,
    },
  };
  const url = typeof process !== "undefined" ? process.env.DYAD_SYNC_URL : undefined;
  if (url) {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sync),
    }).catch(() => {});
    if (isDev) console.log("[Dyad] POST sent →", url, sync);
  } else if (isDev) {
    console.log("[Dyad] (no DYAD_SYNC_URL) payload that would be sent:", JSON.stringify(sync, null, 2));
  }
}
