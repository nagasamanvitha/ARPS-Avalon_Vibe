"use client";

import { useState, useEffect, useCallback } from "react";

interface RelayEventPayload {
  type: string;
  timestamp: string;
  input: { arr: number; renewalDate: string };
  resultMeta: {
    recommendedActionId: string;
    conflictDetected?: boolean;
    auditSteps: number;
  };
  netValueScore?: number;
  liabilityExposure?: number;
  policyCheckStatus?: "allowed" | "violation";
}

interface StoredRelayEvent {
  id: string;
  at: string;
  payload: RelayEventPayload;
}

interface EchoEvent {
  id: string;
  receivedAt: string;
  payload: RelayEventPayload;
}

export function RelayStream() {
  const [events, setEvents] = useState<StoredRelayEvent[]>([]);
  const [echoEvents, setEchoEvents] = useState<EchoEvent[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [externalUrl, setExternalUrl] = useState("");
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "ok" | "err">("idle");

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const [res, echoRes] = await Promise.all([
        fetch("/api/relay/events"),
        fetch("/api/relay/echo/events"),
      ]);
      const data = res.ok ? await res.json() : { events: [] };
      const echoData = echoRes.ok ? await echoRes.json() : { events: [] };
      setEvents(data.events ?? []);
      setEchoEvents(echoData.events ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
    const t = setInterval(fetchEvents, 4000);
    return () => clearInterval(t);
  }, [fetchEvents]);

  const sendTestToExternal = useCallback(async () => {
    const url = externalUrl.trim();
    if (!url) return;
    setSendStatus("sending");
    try {
      const last = events[0];
      const payload = last
        ? last.payload
        : {
            type: "arps.solve.completed",
            timestamp: new Date().toISOString(),
            input: { arr: 120000, renewalDate: "2025-03-15" },
            resultMeta: { recommendedActionId: "strategic-pivot", conflictDetected: true, auditSteps: 3 },
            netValueScore: 118400,
            liabilityExposure: 240000,
            policyCheckStatus: "allowed",
          };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setSendStatus(res.ok ? "ok" : "err");
      setTimeout(() => setSendStatus("idle"), 2000);
    } catch {
      setSendStatus("err");
      setTimeout(() => setSendStatus("idle"), 2000);
    }
  }, [externalUrl, events]);

  return (
    <div className="rounded-lg border border-slate-600 bg-slate-800/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-2 flex items-center justify-between text-left text-sm font-medium text-slate-200 hover:bg-slate-700/50"
      >
        <span className="flex items-center gap-2">
          <span className="text-cyan-400">Relay</span>
          <span className="text-slate-500">
            — internal bus ({events.length}) · external echo ({echoEvents.length})
          </span>
        </span>
        <span className="text-slate-500">{open ? "▼" : "▶"}</span>
      </button>
      {open && (
        <div className="border-t border-slate-600 p-4 space-y-4 max-h-[28rem] overflow-y-auto">
          <div className="flex justify-between items-start gap-2">
            <p className="text-xs text-slate-400 flex-1">
              Every solve is relayed to the internal bus, then POSTed to an external URL. Set{" "}
              <code className="text-cyan-300 bg-slate-900/80 px-1 rounded">RELAY_WEBHOOK_URL</code> in{" "}
              <code className="text-slate-300 bg-slate-900/80 px-1 rounded">.env.local</code> to your webhook (e.g.{" "}
              <a
                href="https://webhook.site"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-400 hover:underline"
              >
                webhook.site
              </a>
              ) to see real external integration.
            </p>
            <button
              type="button"
              onClick={fetchEvents}
              disabled={loading}
              className="text-xs text-cyan-400 hover:text-cyan-300 disabled:opacity-50 shrink-0"
            >
              {loading ? "…" : "Refresh"}
            </button>
          </div>

          {/* Real external: paste URL and send test */}
          <div className="rounded border border-slate-600 bg-slate-900/40 p-3 space-y-2">
            <div className="text-xs font-medium text-cyan-300">Real external Relay</div>
            <p className="text-xs text-slate-400">
              Paste a webhook URL (e.g. from webhook.site), then click Send. Your server will receive the same JSON we
              send when <code className="text-slate-300">RELAY_WEBHOOK_URL</code> is set.
            </p>
            <div className="flex gap-2 flex-wrap">
              <input
                type="url"
                placeholder="https://webhook.site/your-id or https://your-server.com/relay"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                className="flex-1 min-w-[200px] rounded border border-slate-600 bg-slate-800 px-2 py-1.5 text-xs text-slate-200 placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={sendTestToExternal}
                disabled={!externalUrl.trim() || sendStatus === "sending"}
                className="rounded border border-cyan-500/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/30 disabled:opacity-50"
              >
                {sendStatus === "sending" ? "Sending…" : sendStatus === "ok" ? "Sent ✓" : sendStatus === "err" ? "Failed" : "Send test event"}
              </button>
            </div>
          </div>

          {/* Internal bus */}
          <div>
            <div className="text-xs font-medium text-slate-400 mb-2">Internal bus (relayed events)</div>
            {events.length === 0 ? (
              <p className="text-xs text-slate-500">No events yet. Run a solve or click &quot;See demo result&quot;.</p>
            ) : (
              <ul className="space-y-2">
                {events.slice(0, 8).map((e) => (
                  <li key={e.id} className="text-xs rounded border border-slate-600 bg-slate-900/50 p-2 font-mono">
                    <div className="text-slate-400 mb-1">{e.at} · {e.payload.type}</div>
                    <div className="text-slate-300">
                      ARR ${e.payload.input.arr.toLocaleString()} · Renewal {e.payload.input.renewalDate} →{" "}
                      <span className="text-cyan-300">{e.payload.resultMeta.recommendedActionId}</span>
                      {e.payload.resultMeta.conflictDetected && (
                        <span className="ml-1 text-amber-400">· conflict</span>
                      )}
                    </div>
                    {(e.payload.netValueScore != null || e.payload.liabilityExposure != null || e.payload.policyCheckStatus) && (
                      <div className="mt-1.5 text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                        {e.payload.netValueScore != null && (
                          <span>netValueScore: <span className="text-emerald-400">{e.payload.netValueScore.toLocaleString()}</span></span>
                        )}
                        {e.payload.liabilityExposure != null && (
                          <span>liabilityExposure: <span className="text-amber-400">{e.payload.liabilityExposure.toLocaleString()}</span></span>
                        )}
                        {e.payload.policyCheckStatus && (
                          <span>policyCheckStatus: <span className="text-cyan-400">{e.payload.policyCheckStatus}</span></span>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* External consumer (echo) */}
          <div>
            <div className="text-xs font-medium text-slate-400 mb-2">
              Received by external consumer (POST /api/relay/echo)
            </div>
            <p className="text-xs text-slate-500 mb-2">
              In dev, when <code className="text-slate-400">RELAY_WEBHOOK_URL</code> is not set, we also POST to this
              echo endpoint so you see the same payload an external service would get.
            </p>
            {echoEvents.length === 0 ? (
              <p className="text-xs text-slate-500">No echo events yet.</p>
            ) : (
              <ul className="space-y-2">
                {echoEvents.slice(0, 5).map((e) => (
                  <li key={e.id} className="text-xs rounded border border-emerald-800/50 bg-emerald-900/20 p-2 font-mono">
                    <div className="text-slate-400 mb-1">Received {e.receivedAt}</div>
                    <div className="text-slate-300">
                      ARR ${e.payload.input.arr.toLocaleString()} → {e.payload.resultMeta.recommendedActionId}
                    </div>
                    {(e.payload.netValueScore != null || e.payload.liabilityExposure != null || e.payload.policyCheckStatus) && (
                      <div className="mt-1.5 text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                        {e.payload.netValueScore != null && <span>netValueScore: {e.payload.netValueScore.toLocaleString()}</span>}
                        {e.payload.liabilityExposure != null && <span>liabilityExposure: {e.payload.liabilityExposure.toLocaleString()}</span>}
                        {e.payload.policyCheckStatus && <span>policyCheckStatus: {e.payload.policyCheckStatus}</span>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
