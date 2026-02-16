/**
 * Tool integrations — Relay, Creo, Mocha, Ideavo, Dyad.
 * All are side-effect only; they do not change API response or core behavior.
 */
import { relaySolve } from "./relay";
import { creoRecordRun } from "./creo";
import { mochaValidateResult } from "./mocha";
import { ideavoCapture } from "./ideavo";
import { dyadSync } from "./dyad";
import type { ARPSResult, SolveInput } from "@/lib/types";

const isDev = typeof process !== "undefined" && process.env.NODE_ENV === "development";

/** Run all tool integrations after a successful solve. Fire-and-forget; never affects response. */
export function notifyTools(input: SolveInput, result: ARPSResult): void {
  const run = async () => {
    if (isDev) {
      console.log("\n---------- [Tools] Solve completed — Relay, Creo, Mocha, Ideavo, Dyad ----------");
    }
    await relaySolve(input, result);
    await creoRecordRun(input, result);
    await mochaValidateResult(result);
    await ideavoCapture(input, result);
    await dyadSync(input, result);
    if (isDev) console.log("---------- [Tools] Done ----------\n");
  };
  run().catch(() => {});
}

export { relaySolve } from "./relay";
export { creoRecordRun } from "./creo";
export { mochaValidateResult } from "./mocha";
export { ideavoCapture } from "./ideavo";
export { dyadSync } from "./dyad";
