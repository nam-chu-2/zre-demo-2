import { NextRequest, NextResponse } from "next/server";
import { getData, getMessage, setTriage } from "@/lib/store";
import { triageMessage, withFallback } from "@/lib/claude";
import { fallbackTriage } from "@/lib/fallbacks";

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
    () => triageMessage(message, tenant, propertyName),
    () => fallbackTriage(message, tenant)
  );

  const updated = setTriage(messageId, result);
  return NextResponse.json({ message: updated, source });
}
