"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  CategoryBadge,
  PageHeader,
  Spinner,
  UrgencyBadge,
} from "@/components/ui";
import type { Message, Property, Tenant, Ticket } from "@/lib/types";

const CHANNEL_ICON: Record<string, string> = {
  email: "✉️",
  sms: "💬",
  portal: "🏠",
};

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function InboxPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [triaging, setTriaging] = useState(false);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const [createdTicket, setCreatedTicket] = useState<Ticket | null>(null);
  const [showSimulate, setShowSimulate] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/messages");
    const data = await res.json();
    setMessages(data.messages);
    setTenants(data.tenants);
    setProperties(data.properties);
    setSelectedId((prev) => prev ?? data.messages[0]?.id ?? null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selected = useMemo(
    () => messages.find((m) => m.id === selectedId) ?? null,
    [messages, selectedId]
  );
  const tenantOf = useCallback(
    (id: string) => tenants.find((t) => t.id === id),
    [tenants]
  );

  useEffect(() => {
    setReplyDraft(selected?.triage?.suggestedReply ?? "");
    setCreatedTicket(null);
  }, [selectedId, selected?.triage?.suggestedReply]);

  function showToast(text: string) {
    setToast(text);
    setTimeout(() => setToast(null), 3500);
  }

  async function triage() {
    if (!selected) return;
    setTriaging(true);
    try {
      const res = await fetch("/api/ai/triage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId: selected.id }),
      });
      const data = await res.json();
      if (data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === data.message.id ? data.message : m))
        );
      }
    } finally {
      setTriaging(false);
    }
  }

  async function createTicket() {
    if (!selected) return;
    setCreatingTicket(true);
    try {
      const res = await fetch("/api/ai/create-ticket", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId: selected.id }),
      });
      const data = await res.json();
      if (data.ticket) {
        setCreatedTicket(data.ticket);
        showToast("Maintenance ticket created ✨");
      }
    } finally {
      setCreatingTicket(false);
    }
  }

  async function sendReply() {
    if (!selected || !replyDraft.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId: selected.id, reply: replyDraft }),
      });
      const data = await res.json();
      if (data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === data.message.id ? data.message : m))
        );
        showToast("Reply sent to tenant");
      }
    } finally {
      setSendingReply(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Tenant Inbox"
        subtitle="Every tenant message across email, SMS, and the portal — triaged by AI"
      >
        <Button variant="secondary" onClick={() => setShowSimulate(true)}>
          + Simulate incoming message
        </Button>
      </PageHeader>

      <div className="flex min-h-0 flex-1 gap-4 px-8 pb-8">
        {/* Message list */}
        <Card className="flex w-96 shrink-0 flex-col overflow-hidden">
          <div className="overflow-y-auto">
            {messages.map((msg) => {
              const tenant = tenantOf(msg.tenantId);
              const active = msg.id === selectedId;
              return (
                <button
                  key={msg.id}
                  onClick={() => setSelectedId(msg.id)}
                  className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition-colors ${
                    active ? "bg-indigo-50" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      {msg.status === "new" && (
                        <span className="h-2 w-2 rounded-full bg-indigo-500" />
                      )}
                      {tenant?.name}
                      <span className="font-normal text-slate-400">
                        · {tenant?.unit}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {CHANNEL_ICON[msg.channel]} {timeAgo(msg.receivedAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[13px] text-slate-600">
                    {msg.subject ?? msg.body}
                  </div>
                  <div className="mt-1.5 flex gap-1.5">
                    {msg.triage && <UrgencyBadge urgency={msg.triage.urgency} />}
                    {msg.triage && <CategoryBadge label={msg.triage.category} />}
                    {msg.status === "replied" && (
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                        replied
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Detail pane */}
        <Card className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {selected ? (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {selected.subject ?? "(no subject)"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {tenantOf(selected.tenantId)?.name} · Unit{" "}
                    {tenantOf(selected.tenantId)?.unit} ·{" "}
                    {
                      properties.find(
                        (p) => p.id === tenantOf(selected.tenantId)?.propertyId
                      )?.name
                    }{" "}
                    · via {selected.channel}
                  </p>
                </div>
                {!selected.triage && (
                  <Button onClick={triage} disabled={triaging}>
                    {triaging ? (
                      <>
                        <Spinner className="border-white/40 border-t-white" />
                        Triaging…
                      </>
                    ) : (
                      <>✨ Triage with AI</>
                    )}
                  </Button>
                )}
              </div>

              <div className="mt-4 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                {selected.body}
              </div>

              {selected.triage && (
                <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/50 p-5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-indigo-900">
                      ✨ AI Triage
                    </span>
                    <UrgencyBadge urgency={selected.triage.urgency} />
                    <CategoryBadge label={selected.triage.category} />
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                    {selected.triage.summary}
                  </p>

                  {selected.triage.category === "maintenance" && (
                    <div className="mt-3">
                      {createdTicket ? (
                        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                          ✓ Ticket created: <strong>{createdTicket.title}</strong>
                          <Link
                            href="/maintenance"
                            className="ml-auto font-medium text-emerald-700 underline"
                          >
                            View on board →
                          </Link>
                        </div>
                      ) : (
                        <Button
                          variant="secondary"
                          onClick={createTicket}
                          disabled={creatingTicket}
                        >
                          {creatingTicket ? (
                            <>
                              <Spinner /> Creating ticket…
                            </>
                          ) : (
                            <>🔧 Create maintenance ticket</>
                          )}
                        </Button>
                      )}
                    </div>
                  )}

                  <div className="mt-4">
                    <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Suggested reply {selected.status === "replied" && "(sent)"}
                    </div>
                    {selected.status === "replied" ? (
                      <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
                        {selected.reply}
                      </div>
                    ) : (
                      <>
                        <textarea
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                          rows={5}
                          className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-800 focus:border-indigo-400 focus:outline-none"
                        />
                        <div className="mt-2 flex justify-end">
                          <Button onClick={sendReply} disabled={sendingReply || !replyDraft.trim()}>
                            {sendingReply ? (
                              <>
                                <Spinner className="border-white/40 border-t-white" />
                                Sending…
                              </>
                            ) : (
                              "Send reply"
                            )}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              Select a message
            </div>
          )}
        </Card>
      </div>

      {showSimulate && (
        <SimulateModal
          tenants={tenants}
          onClose={() => setShowSimulate(false)}
          onCreated={(msg) => {
            setShowSimulate(false);
            setMessages((prev) => [msg, ...prev]);
            setSelectedId(msg.id);
            showToast("New message received");
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

function SimulateModal({
  tenants,
  onClose,
  onCreated,
}: {
  tenants: Tenant[];
  onClose: () => void;
  onCreated: (msg: Message) => void;
}) {
  const [tenantId, setTenantId] = useState(tenants[0]?.id ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (!tenantId || !body.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tenantId, subject, body, channel: "portal" }),
      });
      const data = await res.json();
      if (data.message) onCreated(data.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <h3 className="text-base font-semibold text-slate-900">
          Simulate incoming tenant message
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Type anything a tenant might send — then watch the AI triage it live.
        </p>
        <div className="mt-4 space-y-3">
          <select
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} — {t.unit}
              </option>
            ))}
          </select>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject (optional)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Message body…"
            rows={4}
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={submitting || !body.trim()}>
            {submitting ? "Sending…" : "Send message"}
          </Button>
        </div>
      </div>
    </div>
  );
}
