# ARPS-CORE — Architecture 

## High-level flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           USER / LEADERSHIP                                  │
│  "Why is this $120k account at risk? What should we do? Is it compliant?"   │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  INPUT LAYER                                                                │
│  • CRM snapshot (CSV/JSON)   • Support ticket   • Slack/email thread       │
│  • ARR, renewal date         • Team capacity    • Policy rules (discount, $)│
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  GEMINI 3 — MULTI-AGENT PIPELINE                                            │
│                                                                             │
│  ┌──────────────────┐    ┌──────────────────────┐    ┌──────────────────┐  │
│  │ CONTEXT WEAVER    │───▶│ RESOURCE ALLOCATOR   │───▶│ POLICY ENFORCER  │  │
│  │ (Gemini 3)        │    │ (Gemini 3, high     │    │ (Gemini 3 Flash) │  │
│  │                   │    │  thinking)           │    │                  │  │
│  │ • Multimodal fuse │    │ • Rank 3 actions     │    │ • Check discount │  │
│  │ • Causal drivers  │    │   by ROI             │    │   cap, budget    │  │
│  │ • Plain-English   │    │ • Counterfactual     │    │ • Allow / reject │  │
│  │   summary         │    │   reasoning          │    │   + alternative  │  │
│  │ • includeThoughts │    │ • responseSchema     │    │ • responseSchema │  │
│  └──────────────────┘    └──────────────────────┘    └──────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  TOOL INTEGRATIONS (side-effect only; response unchanged)                   │
│  • Relay  — real: every solve → internal event bus (always); view at        │
│             GET /api/relay/events and Relay panel on page. Optional:         │
│             RELAY_WEBHOOK_URL to forward.                                   │
│  • Creo   — record run to CREO_ENDPOINT                                     │
│  • Mocha  — validate result shape → MOCHA_VALIDATION_WEBHOOK                │
│  • Ideavo — capture run for ideas → IDEAVO_CAPTURE_URL                      │
│  • Dyad   — sync summary to paired channel → DYAD_SYNC_URL                   │
│  Relay always runs; others optional (env vars); fire-and-forget.            │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  OUTPUT UI                                                                  │
│  • Revenue Risk Summary   • Ranked actions (ROI)   • Policy compliance      │
│  • Thought signatures     • Audit log (Gemini explanation)                  │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Gemini 3 usage (technical)

| Component        | Model                     | Config / behavior |
|-----------------|---------------------------|-------------------|
| Context Weaver  | gemini-3-pro-preview or gemini-3-flash-preview | `thinkingLevel: "high"`, `includeThoughts: true`, `responseSchema` (causal JSON). |
| Resource Allocator | Same                     | `thinkingLevel: "high"`, `includeThoughts: true`, `responseSchema` (rankedActions + recommendedActionId). |
| Policy Enforcer | gemini-3-flash-preview   | `responseSchema` (allowed, violation, explanation). No thinking (low latency). |

All agents use **Gemini 3 only** (no 2.x). Structured outputs feed the UI (cards, tables); thought signatures are shown in the sidebar.


- **Technical (40%):** Real app, Gemini 3–only, multi-agent, structured outputs, thought visibility.
- **Impact (20%):** Revenue protection for every SaaS; CRO/CFO pain; scalable.
- **Innovation (30%):** Causal + counterfactual + policy in one flow; not a churn score.
- **Presentation (10%):** Clear problem, 3-min demo, docs, and this architecture.

---

## Tool integrations (Relay, Creo, Mocha, Ideavo, Dyad)

After each successful solve, the API calls `notifyTools(input, result)` from `lib/tools`. These integrations are **side-effect only**: they do not change the request, the result, or any core behavior.

| Tool    | Purpose                    | Env var                     | When it runs        |
|---------|----------------------------|-----------------------------|---------------------|
| **Relay**  | **Real:** relay to internal bus (always); optional webhook | `RELAY_WEBHOOK_URL` (optional) | After result is built |
| **Creo**   | Record run for traceability  | `CREO_ENDPOINT`             | After result is built |
| **Mocha**  | Validate result shape        | `MOCHA_VALIDATION_WEBHOOK`  | After result is built |
| **Ideavo** | Capture run for ideas        | `IDEAVO_CAPTURE_URL`        | After result is built |
| **Dyad**   | Sync to paired channel       | `DYAD_SYNC_URL`             | After result is built |

- **Location:** `lib/tools/` — `relay.ts`, `relay-store.ts` (in-memory event bus), `creo.ts`, `mocha.ts`, `ideavo.ts`, `dyad.ts`, `index.ts`. **Relay (real):** every solve is appended to the store; `GET /api/relay/events` returns recent events; the Relay panel on the page shows the stream. Optional: set `RELAY_WEBHOOK_URL` to also POST each event to an external URL.
- **Orchestration:** Solve route builds `result`, then calls `notifyTools(input, result)` (fire-and-forget). Response is still `NextResponse.json(result)`.
- **Optional:** If an env var is not set, that tool does nothing. Failures are caught and do not affect the API response.

**Relay payload (POST to external webhook)**  
Every relayed event POSTed to `RELAY_WEBHOOK_URL` has this shape (rich metadata for downstream systems):

```json
{
  "type": "arps.solve.completed",
  "timestamp": "2026-02-16T07:42:29.362Z",
  "input": { "arr": 120000, "renewalDate": "2025-03-15" },
  "resultMeta": {
    "recommendedActionId": "strategic-pivot",
    "conflictDetected": true,
    "auditSteps": 3
  },
  "netValueScore": 118400,
  "liabilityExposure": 240000,
  "policyCheckStatus": "allowed"
}
```

- `netValueScore` = expected revenue saved − estimated cost ($).  
- `liabilityExposure` = liability mitigation estimate ($) when conflict detected.  
- `policyCheckStatus` = `"allowed"` or `"violation"`.

**Relay in production**  
The Relay webhook is an **extension hook**: one POST per solve, no change to core ARPS output. In production, that webhook can drive:

- **Trigger Slack alert to CRO** — e.g. when `conflictDetected` or `policyCheckStatus === "violation"`.
- **Open Jira ticket automatically** — from `recommendedActionId` and `resultMeta`.
- **Send billing system warning** — using `arr`, `renewalDate`, `netValueScore`.
- **Log to audit platform** — full payload for compliance trail.
- **Notify compliance team** — when `policyCheckStatus === "violation"` or `liabilityExposure` above threshold.
- **Update revenue dashboard** — `netValueScore`, `arr`, `resultMeta`.

You built the extension hook. That’s powerful.

**Why these tools (theory)**  
They let ARPS plug into your stack without changing core behavior: **Relay** = event forwarding to queues/analytics; **Creo** = run recording for audit; **Mocha** = result-shape validation (contract testing); **Ideavo** = capture for feedback/ideas; **Dyad** = sync to a paired system. All are side-effect only; the API output is unchanged.

**How to use**  
Set the corresponding URL in `.env.local` (e.g. `RELAY_WEBHOOK_URL=https://...`). After each successful solve, the app POSTs the JSON above to that URL. Restart the dev server after editing `.env.local`. To test without a backend, use a request catcher (e.g. webhook.site) as the URL.
