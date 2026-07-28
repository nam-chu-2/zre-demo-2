import seedRaw from "@/data/seed.json";
import type {
  Message,
  SeedData,
  Ticket,
  TicketStatus,
  Transaction,
  TriageResult,
} from "./types";

// Months covered by the demo dataset (rent is generated for each).
const MONTHS = ["2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07"];
// Robert Ellison (TH-3) has not paid July rent yet — see msg_09.
const UNPAID = new Set(["t10:2026-07"]);

interface Store {
  data: SeedData;
}

function buildSeed(): SeedData {
  const raw = JSON.parse(JSON.stringify(seedRaw)) as Omit<SeedData, "transactions"> & {
    expenses: Transaction[];
  };

  const rent: Transaction[] = [];
  raw.tenants.forEach((tenant, idx) => {
    for (const month of MONTHS) {
      if (UNPAID.has(`${tenant.id}:${month}`)) continue;
      const day = String((idx % 3) + 1).padStart(2, "0");
      rent.push({
        id: `tx_r_${tenant.id}_${month}`,
        propertyId: tenant.propertyId,
        tenantId: tenant.id,
        type: "income",
        category: "rent",
        amount: tenant.rentAmount,
        date: `${month}-${day}`,
        description: `Rent - ${tenant.name} (${tenant.unit})`,
      });
    }
  });

  return {
    properties: raw.properties,
    tenants: raw.tenants,
    messages: raw.messages,
    tickets: raw.tickets,
    transactions: [...rent, ...raw.expenses],
  };
}

// globalThis cache so Next.js dev-mode HMR doesn't reset state mid-demo.
const globalStore = globalThis as unknown as { __ppStore?: Store };

function store(): Store {
  if (!globalStore.__ppStore) {
    globalStore.__ppStore = { data: buildSeed() };
  }
  return globalStore.__ppStore;
}

export function getData(): SeedData {
  return store().data;
}

export function getMessage(id: string): Message | undefined {
  return store().data.messages.find((m) => m.id === id);
}

export function addMessage(msg: Message): Message {
  store().data.messages.unshift(msg);
  return msg;
}

export function setTriage(id: string, triage: TriageResult): Message | undefined {
  const msg = getMessage(id);
  if (msg) {
    msg.triage = triage;
    if (msg.status === "new") msg.status = "triaged";
  }
  return msg;
}

export function setReply(id: string, reply: string): Message | undefined {
  const msg = getMessage(id);
  if (msg) {
    msg.reply = reply;
    msg.status = "replied";
  }
  return msg;
}

export function addTicket(ticket: Ticket): Ticket {
  store().data.tickets.unshift(ticket);
  return ticket;
}

export function updateTicketStatus(id: string, status: TicketStatus): Ticket | undefined {
  const ticket = store().data.tickets.find((t) => t.id === id);
  if (ticket) ticket.status = status;
  return ticket;
}

export function nextId(prefix: string): string {
  const n = (globalStore.__ppStore!.data.messages.length +
    globalStore.__ppStore!.data.tickets.length +
    Date.now()) % 100000;
  return `${prefix}_${n.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
