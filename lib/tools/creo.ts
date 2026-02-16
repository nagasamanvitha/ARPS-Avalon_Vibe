/**
 * Creo — create/record solve run for traceability.
 * Side-effect only; does not modify API response.
 */
import type { ARPSResult, SolveInput } from "@/lib/types";

const isDev = typeof process !== "undefined" && process.env.NODE_ENV === "development";

export async function creoRecordRun(input: SolveInput, result: ARPSResult): Promise<void> {
  const run = {
    tool: "creo",
    at: new Date().toISOString(),
    arr: input.arr,
    recommendedActionId: result.recommendedActionId,
  };
  const url = typeof process !== "undefined" ? process.env.CREO_ENDPOINT : undefined;
  if (url) {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(run),
    }).catch(() => {});
    if (isDev) console.log("[Creo] POST sent →", url, run);
  } else if (isDev) {
    console.log("[Creo] (no CREO_ENDPOINT) payload that would be sent:", JSON.stringify(run, null, 2));
  }
}
