/**
 * Ideavo — capture run for idea/feedback pipeline.
 * Side-effect only; does not modify API response.
 */
import type { ARPSResult, SolveInput } from "@/lib/types";

const isDev = typeof process !== "undefined" && process.env.NODE_ENV === "development";

export async function ideavoCapture(input: SolveInput, result: ARPSResult): Promise<void> {
  const capture = {
    tool: "ideavo",
    at: new Date().toISOString(),
    arr: input.arr,
    conflictDetected: result.conflictDetected,
    finalRecommendation: result.finalRecommendation,
  };
  const url = typeof process !== "undefined" ? process.env.IDEAVO_CAPTURE_URL : undefined;
  if (url) {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(capture),
    }).catch(() => {});
    if (isDev) console.log("[Ideavo] POST sent →", url, capture);
  } else if (isDev) {
    console.log("[Ideavo] (no IDEAVO_CAPTURE_URL) payload that would be sent:", JSON.stringify(capture, null, 2));
  }
}
