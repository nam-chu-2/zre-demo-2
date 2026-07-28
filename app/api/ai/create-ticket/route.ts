import { NextRequest, NextResponse } from "next/server";
import { addTicket, getData, getMessage, nextId } from "@/lib/store";
import { extractTicket, withFallback } from "@/lib/claude";
import { fallbackTicket } from "@/lib/fallbacks";
import type { Ticket } from "@/lib/types";

export async function POST(req: NextRequest) {
  const { messageId } = await req.json();
  const message = getMessage(messageId);
  if (!message) {
    return NextResponse.json({ error: "message not found" }, { status: 404 });
  }

  const { tenants, properties } = getData();
  const tenant = tenants.find((t) => t.id === message.tenantId);
  const propertyName =
    properties.find((p) => p.id === tenant?.propertyId)?.name ?? "the property";

  const { result, source } = await withFallback(
    () => extractTicket(message, tenant, propertyName),
    () => fallbackTicket(message, tenant)
  );

  const ticket: Ticket = {
    id: nextId("tk"),
    propertyId: tenant?.propertyId ?? properties[0].id,
    tenantId: message.tenantId,
    ...result,
    status: "new",
    createdAt: new Date().toISOString(),
    sourceMessageId: message.id,
  };
  addTicket(ticket);

  return NextResponse.json({ ticket, source }, { status: 201 });
}
