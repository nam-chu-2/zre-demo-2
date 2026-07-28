import { NextRequest, NextResponse } from "next/server";
import { addMessage, getData, nextId, setReply } from "@/lib/store";
import type { Message } from "@/lib/types";

export function GET() {
  const { messages, tenants, properties } = getData();
  return NextResponse.json({ messages, tenants, properties });
}

// POST body: { tenantId, body, subject?, channel? } → simulate an incoming message
// POST body: { messageId, reply } → send a reply (marks message replied)
export async function POST(req: NextRequest) {
  const payload = await req.json();

  if (payload.messageId && typeof payload.reply === "string") {
    const msg = setReply(payload.messageId, payload.reply);
    if (!msg) return NextResponse.json({ error: "message not found" }, { status: 404 });
    return NextResponse.json({ message: msg });
  }

  const { tenantId, body, subject, channel } = payload;
  if (!tenantId || !body) {
    return NextResponse.json({ error: "tenantId and body are required" }, { status: 400 });
  }
  const msg: Message = {
    id: nextId("msg"),
    tenantId,
    channel: channel ?? "portal",
    subject: subject || undefined,
    body,
    receivedAt: new Date().toISOString(),
    status: "new",
  };
  addMessage(msg);
  return NextResponse.json({ message: msg }, { status: 201 });
}
