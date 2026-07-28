import Anthropic from "@anthropic-ai/sdk";
import type { Message, Tenant, TicketCategory, TicketPriority, TriageResult } from "./types";

// Server-side only — this module must never be imported by a client component.
const MODEL = "claude-opus-5";
// Server-side refusal fallbacks: if a safety classifier declines a request,
// the API re-runs it on Anthropic's recommended fallback model in the same call.
const BETAS = ["server-side-fallback-2026-07-01"];

let _client: Anthropic | null = null;
function client(): Anthropic {
  if (!_client) _client = new Anthropic();
  return _client;
}

export function isOffline(): boolean {
  return process.env.DEMO_MODE === "offline" || !process.env.ANTHROPIC_API_KEY;
}

export type AISource = "ai" | "fallback";

// Run a Claude call with a canned fallback. Any failure (auth, network, 429,
// timeout, refusal) degrades silently to the fallback so the demo never breaks.
export async function withFallback<T>(
  fn: () => Promise<T>,
  fallback: () => T
): Promise<{ result: T; source: AISource }> {
  if (isOffline()) return { result: fallback(), source: "fallback" };
  try {
    return { result: await fn(), source: "ai" };
  } catch (err) {
    console.error("[claude] falling back to canned response:", err);
    return { result: fallback(), source: "fallback" };
  }
}

function firstText(response: Anthropic.Beta.BetaMessage): string {
  if (response.stop_reason === "refusal") {
    throw new Error("request was declined by safety classifiers");
  }
  const block = response.content.find((b) => b.type === "text");
  if (!block || !("text" in block)) throw new Error("no text block in response");
  return block.text;
}

const TRIAGE_SCHEMA = {
  type: "object",
  properties: {
    urgency: { type: "string", enum: ["emergency", "high", "normal", "low"] },
    category: {
      type: "string",
      enum: ["maintenance", "payment", "complaint", "lease", "general"],
    },
    summary: {
      type: "string",
      description:
        "1-2 sentence summary of the message for the property manager, naming the tenant and unit.",
    },
    suggestedReply: {
      type: "string",
      description:
        "A warm, professional reply the property manager could send as-is. Address the tenant by first name. Be specific about next steps.",
    },
  },
  required: ["urgency", "category", "summary", "suggestedReply"],
  additionalProperties: false,
} as const;

export async function triageMessage(
  message: Message,
  tenant: Tenant | undefined,
  propertyName: string
): Promise<TriageResult> {
  const response = await client().beta.messages.create(
    {
      model: MODEL,
      max_tokens: 4096,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: TRIAGE_SCHEMA } },
      system:
        "You are the AI assistant inside PropertyPilot, a property management tool. You triage incoming tenant messages for a small residential landlord. Classify urgency and category, summarize for the manager, and draft a reply the manager could send with minimal edits. Emergencies are active water/gas/electrical hazards, no heat or hot water, or security issues. Never promise specific costs or legal outcomes.",
      messages: [
        {
          role: "user",
          content: `Tenant: ${tenant?.name ?? "Unknown"} — Unit ${tenant?.unit ?? "?"}, ${propertyName}. Monthly rent: $${tenant?.rentAmount ?? "?"}. Lease ends: ${tenant?.leaseEnd ?? "?"}.\nChannel: ${message.channel}. Received: ${message.receivedAt}.\n\nSubject: ${message.subject ?? "(none)"}\n\nMessage:\n${message.body}`,
        },
      ],
    },
    { timeout: 25_000 }
  );
  return JSON.parse(firstText(response)) as TriageResult;
}

const TICKET_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "Short work-order title ending with the unit, e.g. 'Burst pipe under kitchen sink - Unit 2C'",
    },
    description: {
      type: "string",
      description: "2-3 sentence work order description for a contractor: the problem, what the tenant already tried, access notes.",
    },
    category: {
      type: "string",
      enum: ["plumbing", "electrical", "hvac", "appliance", "general"],
    },
    priority: { type: "string", enum: ["low", "medium", "high", "emergency"] },
  },
  required: ["title", "description", "category", "priority"],
  additionalProperties: false,
} as const;

export interface TicketDraft {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
}

export async function extractTicket(
  message: Message,
  tenant: Tenant | undefined,
  propertyName: string
): Promise<TicketDraft> {
  const response = await client().beta.messages.create(
    {
      model: MODEL,
      max_tokens: 4096,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: TICKET_SCHEMA } },
      system:
        "You turn tenant maintenance messages into clear work orders for contractors. Be concrete and include any troubleshooting the tenant already did.",
      messages: [
        {
          role: "user",
          content: `Tenant: ${tenant?.name ?? "Unknown"} — Unit ${tenant?.unit ?? "?"}, ${propertyName}.\n\nSubject: ${message.subject ?? "(none)"}\n\nMessage:\n${message.body}`,
        },
      ],
    },
    { timeout: 25_000 }
  );
  return JSON.parse(firstText(response)) as TicketDraft;
}

export async function financeSummary(financeJson: string): Promise<string> {
  const response = await client().beta.messages.create(
    {
      model: MODEL,
      max_tokens: 4096,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "medium" },
      system:
        "You are a property management financial analyst writing for a non-technical landlord. Write 2-3 short paragraphs of plain English: how the month went, what drove any changes, and 1-2 specific things to watch or act on. Use the exact numbers provided — do not recompute or invent figures. No headers, no bullet lists, no markdown.",
      messages: [
        {
          role: "user",
          content: `Here are the aggregated financials for the portfolio (current month: July 2026). Context: the one late July rent is Robert Ellison (TH-3), who has confirmed in writing he'll pay in full plus the late fee on July 31 after a job change. The Fischers' lease (Birch Lane Unit 2, $1,895/mo) expires August 31 and they've asked about renewing.\n\n${financeJson}`,
        },
      ],
    },
    { timeout: 45_000 }
  );
  const text = firstText(response);
  if (!text.trim()) throw new Error("empty summary");
  return text.trim();
}
