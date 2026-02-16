# ARPS-CORE

**The World's First Causal, ROI-Aware Revenue Protection Agent**

Not a dashboard. Not a churn score. ARPS-CORE explains **why** revenue is at risk, **what action** saves the most money, and **why that action is compliant** — using Gemini reasoning.

---


> **"ARPS doesn't predict churn — it decides how to save revenue using causal reasoning and ROI optimization."**

---

## What is built (single flow)

**Scenario:** A $120k ARR customer is at renewal risk. Leadership needs to know:
1. **Why** the account is at risk (causal explanation)
2. **What to do** (ranked actions by ROI)
3. **Why that action is compliant** (policy check)

---

## System components

### 1. Input layer

- **CRM account snapshot** (CSV or JSON paste)
- **Support ticket / conversation** (paste)
- **Slack or email thread** (paste)
- **Account ARR + renewal date**
- **Team capacity** (CS agents, engineers, available hours)
- **Policy rules** (discount cap %, budget cap $, optional description)

### 2. Gemini = the brain (three agents)

| Agent | Role | Gemini use |
|-------|------|------------|
| **Context Weaver** | Causal risk reasoning | Multimodal fusion, `includeThoughts`, `thinkingLevel: "high"` |
| **Resource Allocator** | ROI-based action ranking | **`thinkingLevel: "high"`** (ROI reasoning), structured JSON |
| **Policy Enforcer** | Constraint check | Structured JSON, Gemini 3 Flash |

- **Context Weaver:** Reads CRM + support + Slack together → primary + secondary drivers → plain-English summary.
- **Resource Allocator:** Ranks 3 actions (e.g. discount vs training vs engineering fix) by expected ROI; recommends best.
- **Policy Enforcer:** Checks discount cap, budget cap, team overload → allowed / violation + alternative.

### 3. Tool integrations (optional, side-effect only)

After each successful solve, the app can notify external tools. **None of these change the API response or core behavior.**

| Tool     | Purpose                         | Env var (optional)           |
|----------|---------------------------------|------------------------------|
| **Relay**  | **Real implementation:** every solve is relayed to an internal event bus (always). Optional: forward to `RELAY_WEBHOOK_URL`. | `RELAY_WEBHOOK_URL` (optional) |
| **Creo**   | Record run for traceability    | `CREO_ENDPOINT`              |
| **Mocha**  | Validate result shape          | `MOCHA_VALIDATION_WEBHOOK`   |
| **Ideavo** | Capture run for ideas/feedback | `IDEAVO_CAPTURE_URL`         |
| **Dyad**   | Sync summary to paired channel | `DYAD_SYNC_URL`              |

If an env var is not set, that tool does nothing (except **Relay**, which always runs — see below). Implementations live in `lib/tools/`.

#### Relay — real implementation (always on)

Relay is **actually implemented** and always runs:

1. **Internal event bus** — Every solve (and the demo) is relayed to an in-memory event store. No env var needed.
2. **API** — `GET /api/relay/events` returns the last 50 relayed events (JSON). Open [http://localhost:3000/api/relay/events](http://localhost:3000/api/relay/events) to see them.
3. **UI** — The **Relay** panel at the bottom of the page shows the event stream. Click it to expand and see every relayed solve (ARR, renewal, recommended action, conflict flag). Refreshes every 5s.
4. **Demo** — “See demo result” calls `POST /api/demo`, which returns the demo and runs tools; Relay receives that event too, so you see it in the stream without an API key.
5. **Optional webhook** — If you set `RELAY_WEBHOOK_URL` in `.env.local`, Relay also POSTs each event to that URL (e.g. Slack, queue, analytics).

So Relay is a **true relay**: events always go to the internal bus and are visible in the UI and API; optionally they are forwarded to an external URL.

#### Real external Relay integration (step-by-step)

To see **real** external integration (your app POSTing to a live URL):

1. **Get a webhook URL**  
   Go to [webhook.site](https://webhook.site), open the unique URL they give you (e.g. `https://webhook.site/abc-123-xyz`).

2. **Set it in `.env.local`**  
   Add:
   ```bash
   RELAY_WEBHOOK_URL=https://webhook.site/your-unique-id
   ```
   (Replace with your actual webhook.site URL.)

3. **Restart the dev server**  
   `npm run dev`.

4. **Trigger a solve**  
   Click **“See demo result”** or run a real solve. Each event is POSTed to your webhook.

5. **Check webhook.site**  
   You’ll see the request: method `POST`, body = JSON in this shape (same payload any external consumer gets):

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

   - **netValueScore** = expected revenue saved − cost ($).  
   - **liabilityExposure** = liability mitigation estimate ($) when conflict detected.  
   - **policyCheckStatus** = `"allowed"` or `"violation"`.

**In the UI:** Open the **Relay** panel at the bottom. The “Real external Relay” section has a text field: paste any webhook URL and click **Send test event** to POST the same JSON once without setting `.env.local`.

**Echo (simulated external):** In development, if `RELAY_WEBHOOK_URL` is not set, we also POST each event to `POST /api/relay/echo`. That endpoint accepts the same JSON and stores it so you can see “received by external” in the Relay panel. So you see the full flow (outbound POST + consumer receiving) without configuring a real URL.

#### Relay in production

The Relay webhook is an **extension hook**: one POST per solve, no change to core ARPS output. In production, that webhook can:

- **Trigger Slack alert to CRO** — e.g. when `conflictDetected` or `policyCheckStatus === "violation"`.
- **Open Jira ticket automatically** — from `recommendedActionId` and `resultMeta`.
- **Send billing system warning** — using `arr`, `renewalDate`, `netValueScore`.
- **Log to audit platform** — full payload for compliance trail.
- **Notify compliance team** — when `policyCheckStatus === "violation"` or `liabilityExposure` above threshold.
- **Update revenue dashboard** — `netValueScore`, `arr`, `resultMeta`.

You built the extension hook. That’s powerful.

#### Why these tools (theory)

The tools exist so ARPS can **integrate with the rest of your stack** without changing any decision or output:

- **Relay** — Event forwarding. Every solve becomes an event you can send to queues, analytics, or other services. Theory: *decouple “ARPS decided” from “what happens next”* (Slack, Jira, data lake, etc.).
- **Creo** — Run recording. Each solve is logged for audit and traceability. Theory: *every decision is traceable* for compliance and retrospectives.
- **Mocha** — Result validation. An external checker can confirm the result shape (e.g. schema checks). Theory: *contract testing* so downstream consumers know the API output stays valid.
- **Ideavo** — Idea/feedback capture. Runs (and outcomes) can be sent to a feedback or product pipeline. Theory: *close the loop* from “what we decided” to “what we learn.”
- **Dyad** — Paired sync. A summary is sent to a second system (e.g. mirror for audit, backup, or a partner tool). Theory: *keep two systems in sync* without changing the primary response.

All five are **optional and side-effect only**: the API response and UI are identical whether the tools are enabled or not.

#### How to use the tools

1. **Create or edit `.env.local`** in the project root (same folder as `package.json`).

2. **Add the URL(s)** for the tools you want to enable. Each tool sends a `POST` request with JSON to the URL you set.

   ```bash
   # Optional: enable one or more tools by setting these in .env.local

   # Relay — receive solve events (e.g. webhook endpoint, event bus)
   RELAY_WEBHOOK_URL=https://your-relay-endpoint.com/webhook

   # Creo — record each run (e.g. audit/logging service)
   CREO_ENDPOINT=https://your-creo-service.com/runs

   # Mocha — receive validation result (e.g. contract-test service)
   MOCHA_VALIDATION_WEBHOOK=https://your-mocha-service.com/validate

   # Ideavo — capture runs for ideas/feedback (e.g. product feedback API)
   IDEAVO_CAPTURE_URL=https://your-ideavo-service.com/capture

   # Dyad — sync summary to a paired channel (e.g. audit mirror, backup)
   DYAD_SYNC_URL=https://your-dyad-service.com/sync
   ```

3. **Restart the dev server** after changing `.env.local` (`npm run dev`).

4. **What the app does** — After every successful solve, the API calls each enabled tool in the background (fire-and-forget). Your endpoint receives a `POST` with a JSON body. For Relay, the payload includes `type`, `timestamp`, `input`, `resultMeta`, plus `netValueScore`, `liabilityExposure`, `policyCheckStatus` (see payload example in “Real external Relay integration” above). No code changes are needed beyond setting the env vars.

5. **Testing without a real backend** — Use a request catcher (e.g. [webhook.site](https://webhook.site) or [RequestBin](https://requestbin.com)): get a URL, put it in `.env.local` as one of the vars above, run a solve, and inspect the incoming request.

6. **See it in the terminal (no URLs needed)** — In development, every time a **solve** runs (form submit to the API, not "See demo result"), the **server terminal** (where `npm run dev` is running) prints:
   - A line: `---------- [Tools] Solve completed — Relay, Creo, Mocha, Ideavo, Dyad ----------`
   - For each tool: `[Relay]`, `[Creo]`, `[Mocha]`, `[Ideavo]`, `[Dyad]` plus the **exact JSON payload** that would be POSTed (or was sent if the URL is set).
   - So you can see how each tool works without setting any env vars: run the app, **submit a solve** (fill the form and click solve, or use the API), then look at the terminal.

### 4. Output UI

- **Revenue risk summary** (primary driver, contributors, plain-English)
- **“Why this account is at risk”** (causal explanation)
- **Ranked actions with ROI** (cost, revenue saved, ROI multiplier)
- **Policy compliance** (allowed / violation / alternative)
- **Thought signatures** (Gemini reasoning per agent, expandable sidebar)
- **Audit log** (Gemini explanation per step)

---

## Gemini integration : 

- **Causal reasoning, not generation:** Context Weaver fuses CRM, support, and comms to explain *why*.
- **Counterfactual ROI reasoning:** Resource Allocator uses **high thinking budget** for ROI comparison.
- **Policy-constrained decisions:** Policy Enforcer rejects invalid actions and suggests alternatives.
- **Structured outputs:** `responseMimeType: "application/json"` + `responseSchema` for UI-ready data.
- **Thought signatures:** `includeThoughts: true` for reasoning visibility and multi-turn context.

---

## Run locally

1. **Clone and install**
   ```bash
   cd gemini3
   npm install
   ```

2. **Set API key**
   - Copy `.env.local.example` to `.env.local`
   - Add your [Google AI Studio](https://aistudio.google.com/apikey) key:
   ```bash
   GEMINI_API_KEY=your_key_here
   ```
   Demo mode ("See demo result") works without an API key.

3. **Optional: tool integrations**  
   To enable Relay, Creo, Mocha, Ideavo, or Dyad, set the corresponding URL in `.env.local` (see [ARCHITECTURE.md](./ARCHITECTURE.md#tool-integrations-relay-creo-mocha-ideavo-dyad)). If unset, those tools are no-ops.

4. **Dev server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. **Build for production (e.g. Netlify)**
   ```bash
   npm run build
   npm run start
   ```

---

## Tech stack

- **Next.js 14** (App Router), **React 18**, **TypeScript**
- **@google/genai** — Gemini 3 only (gemini-3-pro-preview / gemini-3-flash-preview)
- **Tailwind CSS** for UI
- **Tool integrations** — Relay, Creo, Mocha, Ideavo, Dyad (`lib/tools/`); optional, side-effect only
- Deploy on **Netlify** or **Vercel** (serverless-friendly; solve runs in-process, no self-fetch)

---

- **Architecture diagram** : see **[ARCHITECTURE.md](./ARCHITECTURE.md)**.

---

## License

MIT.
