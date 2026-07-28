import { NextRequest, NextResponse } from "next/server";
import { addTicket, getData, nextId, updateTicketStatus } from "@/lib/store";
import type { Ticket, TicketStatus } from "@/lib/types";

export function GET() {
  const { tickets, tenants, properties } = getData();
  return NextResponse.json({ tickets, tenants, properties });
}

// Manual ticket creation (the AI path lives in /api/ai/create-ticket)
export async function POST(req: NextRequest) {
  const { propertyId, tenantId, title, description, category, priority, sourceMessageId } =
    await req.json();
  if (!tenantId || !title) {
    return NextResponse.json({ error: "tenantId and title are required" }, { status: 400 });
  }
  const ticket: Ticket = {
    id: nextId("tk"),
    propertyId,
    tenantId,
    title,
    description: description ?? "",
    category: category ?? "general",
    priority: priority ?? "medium",
    status: "new",
    createdAt: new Date().toISOString(),
    sourceMessageId,
  };
  addTicket(ticket);
  return NextResponse.json({ ticket }, { status: 201 });
}

const VALID_STATUSES: TicketStatus[] = ["new", "in_progress", "scheduled", "completed"];

export async function PATCH(req: NextRequest) {
  const { ticketId, status } = await req.json();
  if (!ticketId || !VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: "ticketId and a valid status are required" }, { status: 400 });
  }
  const ticket = updateTicketStatus(ticketId, status);
  if (!ticket) return NextResponse.json({ error: "ticket not found" }, { status: 404 });
  return NextResponse.json({ ticket });
}
