/**
 * Relay event store — in-memory bus for relayed solve events.
 * Every solve is relayed here; optional webhook can also receive a copy.
 */

const MAX_EVENTS = 100;

export interface RelayEventPayload {
  type: string;
  timestamp: string;
  input: { arr: number; renewalDate: string };
  resultMeta: {
    recommendedActionId: string;
    conflictDetected?: boolean;
    auditSteps: number;
  };
  /** Net value ($) of recommended action: expectedRevenueSaved − estimatedCost. */
  netValueScore?: number;
  /** Liability exposure / mitigation estimate ($) when conflict detected. */
  liabilityExposure?: number;
  /** Policy check outcome: "allowed" | "violation". */
  policyCheckStatus?: "allowed" | "violation";
}

export interface StoredRelayEvent {
  id: string;
  at: string;
  payload: RelayEventPayload;
}

const events: StoredRelayEvent[] = [];

let idCounter = 0;

export function appendRelayEvent(payload: RelayEventPayload): StoredRelayEvent {
  const id = `relay-${Date.now()}-${++idCounter}`;
  const stored: StoredRelayEvent = {
    id,
    at: new Date().toISOString(),
    payload,
  };
  events.push(stored);
  if (events.length > MAX_EVENTS) events.shift();
  return stored;
}

export function getRelayEvents(limit = 50): StoredRelayEvent[] {
  return [...events].reverse().slice(0, limit);
}

// --- External consumer (echo) — events received at POST /api/relay/echo (same payload as real external) ---

const MAX_ECHO = 50;
const echoedEvents: { id: string; receivedAt: string; payload: RelayEventPayload }[] = [];
let echoCounter = 0;

export function appendEchoEvent(payload: RelayEventPayload): { id: string; receivedAt: string } {
  const id = `echo-${Date.now()}-${++echoCounter}`;
  const receivedAt = new Date().toISOString();
  echoedEvents.push({ id, receivedAt, payload });
  if (echoedEvents.length > MAX_ECHO) echoedEvents.shift();
  return { id, receivedAt };
}

export function getEchoEvents(limit = 20): { id: string; receivedAt: string; payload: RelayEventPayload }[] {
  return [...echoedEvents].reverse().slice(0, limit);
}
