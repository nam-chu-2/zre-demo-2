import type {
  Message,
  Tenant,
  TicketCategory,
  TicketPriority,
  TriageResult,
} from "./types";

// Canned "AI" results used when the Claude API is unreachable (or DEMO_MODE=offline).
// Keyword heuristics keep the output looking intelligent even fully offline.

const URGENT_WORDS = /burst|flood|leak(ing)? (a lot|everywhere)|no heat|no hot water|gas|smoke|spark|fire|sewage|lock(ed)? out|break.?in/i;
const MAINTENANCE_WORDS = /leak|drip|pipe|sink|faucet|toilet|shower|water heater|ac |a\/c|air condition|heat|furnace|hvac|fridge|dishwasher|washer|dryer|disposal|outlet|light|window|door|garage|fan|broken|repair|fix/i;
const PAYMENT_WORDS = /rent|payment|autopay|late fee|charge|invoice|deposit|withdraw/i;
const LEASE_WORDS = /lease|renew|move.?out|moving out|sublet|notice|term/i;
const COMPLAINT_WORDS = /noise|loud|complain|neighbor|smell|smoking|party|theft|stolen|package/i;

export function fallbackTriage(message: Message, tenant?: Tenant): TriageResult {
  const text = `${message.subject ?? ""} ${message.body}`;
  const name = tenant?.name?.split(" ")[0] ?? "there";
  const unit = tenant?.unit ?? "your unit";

  if (MAINTENANCE_WORDS.test(text)) {
    const emergency = URGENT_WORDS.test(text);
    return {
      urgency: emergency ? "emergency" : "normal",
      category: "maintenance",
      summary: `${tenant?.name ?? "Tenant"} (${unit}) reports a maintenance issue${emergency ? " that needs immediate attention" : ""}. Review the message and dispatch the appropriate vendor.`,
      suggestedReply: emergency
        ? `Hi ${name}, thank you for reporting this right away — I'm treating it as an emergency. I'm contacting our on-call contractor now and will confirm an arrival time with you within the hour. If the situation gets worse in the meantime, please call me directly.`
        : `Hi ${name}, thanks for letting me know. I've logged a maintenance request for ${unit} and will schedule a technician to take a look. I'll follow up with a time window shortly.`,
    };
  }
  if (PAYMENT_WORDS.test(text)) {
    return {
      urgency: "normal",
      category: "payment",
      summary: `${tenant?.name ?? "Tenant"} (${unit}) has a question about rent or payments. Verify against the ledger before responding.`,
      suggestedReply: `Hi ${name}, thanks for reaching out about this. I'm checking our payment records for ${unit} now and will get back to you today with exactly what I find. If anything was charged in error, we'll make it right immediately.`,
    };
  }
  if (LEASE_WORDS.test(text)) {
    return {
      urgency: "normal",
      category: "lease",
      summary: `${tenant?.name ?? "Tenant"} (${unit}) is asking about their lease. Check the lease end date and prepare renewal terms.`,
      suggestedReply: `Hi ${name}, great to hear from you. Let me pull up your lease details and I'll send over the options within a couple of days. Happy to set up a quick call if that's easier.`,
    };
  }
  if (COMPLAINT_WORDS.test(text)) {
    return {
      urgency: "high",
      category: "complaint",
      summary: `${tenant?.name ?? "Tenant"} (${unit}) has raised a complaint that needs follow-up with other residents or building policy.`,
      suggestedReply: `Hi ${name}, I'm sorry you're dealing with this — thank you for flagging it. I'm going to look into it today and will follow up with you by the end of the week with what I've done about it.`,
    };
  }
  return {
    urgency: "low",
    category: "general",
    summary: `${tenant?.name ?? "Tenant"} (${unit}) sent a general inquiry.`,
    suggestedReply: `Hi ${name}, thanks for your message — I'll look into this and get back to you shortly.`,
  };
}

export function fallbackTicket(
  message: Message,
  tenant?: Tenant
): { title: string; description: string; category: TicketCategory; priority: TicketPriority } {
  const text = `${message.subject ?? ""} ${message.body}`;
  let category: TicketCategory = "general";
  if (/pipe|sink|faucet|toilet|shower|water heater|drip|leak|disposal|drain/i.test(text)) category = "plumbing";
  else if (/outlet|light|spark|electric|breaker|fan/i.test(text)) category = "electrical";
  else if (/ac |a\/c|air condition|heat|furnace|hvac|thermostat/i.test(text)) category = "hvac";
  else if (/fridge|dishwasher|washer|dryer|oven|stove|appliance/i.test(text)) category = "appliance";

  const priority: TicketPriority = URGENT_WORDS.test(text)
    ? "emergency"
    : /not urgent|whenever|no rush|slow/i.test(text)
      ? "low"
      : "medium";

  const firstWords = (message.subject ?? message.body).split(/\s+/).slice(0, 8).join(" ");
  return {
    title: `${firstWords} - ${tenant?.unit ?? ""}`.trim(),
    description: message.body.slice(0, 300),
    category,
    priority,
  };
}

// Written against the actual seed numbers (July 2026).
export const FALLBACK_FINANCE_SUMMARY = `July was a solid month overall. You collected $16,845 in rent across 10 of 11 occupied units — a 91% collection rate. The one outstanding balance is Robert Ellison in Harborview TH-3 ($2,200); he has confirmed in writing that he'll pay in full plus the late fee on July 31 after a job change, so this looks like a timing issue rather than a collection risk. Worth a friendly check-in on August 1 if the payment hasn't landed.

Expenses came in at $1,842, up roughly 47% from June. That jump is almost entirely the $890 HVAC repair at Harborview TH-3 (capacitor and refrigerant recharge) — the rest was routine landscaping, utilities, and the $185 water heater fix at TH-2. Net income for the month lands around $15,000, right in line with your six-month average.

Two things to watch heading into August: the Fischers' lease at Birch Lane expires August 31 and they've asked about renewal terms — locking them in early protects $1,895/month of reliable income. And with two HVAC calls this summer, it may be worth pricing a preventive service plan for the Harborview units before next season.`;
