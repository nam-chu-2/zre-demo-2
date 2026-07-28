"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, PageHeader, PriorityBadge } from "@/components/ui";
import type { Property, Tenant, Ticket, TicketStatus } from "@/lib/types";

const COLUMNS: { status: TicketStatus; label: string; accent: string }[] = [
  { status: "new", label: "New", accent: "bg-indigo-500" },
  { status: "in_progress", label: "In Progress", accent: "bg-amber-500" },
  { status: "scheduled", label: "Scheduled", accent: "bg-sky-500" },
  { status: "completed", label: "Completed", accent: "bg-emerald-500" },
];

const CATEGORY_ICON: Record<string, string> = {
  plumbing: "🚿",
  electrical: "⚡",
  hvac: "❄️",
  appliance: "🧺",
  general: "🔨",
};

function daysOld(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day";
  return `${days} days`;
}

export default function MaintenancePage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/tickets");
    const data = await res.json();
    setTickets(data.tickets);
    setTenants(data.tenants);
    setProperties(data.properties);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function moveTicket(ticketId: string, status: TicketStatus) {
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status } : t)));
    await fetch("/api/tickets", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ticketId, status }),
    });
  }

  const open = tickets.filter((t) => t.status !== "completed").length;

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Maintenance"
        subtitle={`${open} open request${open === 1 ? "" : "s"} across 3 properties`}
      />
      <div className="grid min-h-0 flex-1 grid-cols-4 gap-4 px-8 pb-8">
        {COLUMNS.map((col) => {
          const colTickets = tickets.filter((t) => t.status === col.status);
          return (
            <div key={col.status} className="flex min-h-0 flex-col">
              <div className="mb-2.5 flex items-center gap-2 px-1">
                <span className={`h-2 w-2 rounded-full ${col.accent}`} />
                <span className="text-sm font-semibold text-slate-700">{col.label}</span>
                <span className="text-xs text-slate-400">{colTickets.length}</span>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto rounded-xl bg-slate-100/70 p-2.5">
                {colTickets.map((ticket) => {
                  const tenant = tenants.find((t) => t.id === ticket.tenantId);
                  const property = properties.find((p) => p.id === ticket.propertyId);
                  return (
                    <Card key={ticket.id} className="p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold leading-snug text-slate-900">
                          {CATEGORY_ICON[ticket.category]} {ticket.title}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                        {ticket.description}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={ticket.priority} />
                        {ticket.sourceMessageId && (
                          <Link
                            href="/inbox"
                            className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                            title="Created by AI from a tenant message"
                          >
                            ✨ AI-created
                          </Link>
                        )}
                      </div>
                      <div className="mt-2.5 text-[11px] text-slate-400">
                        {tenant?.name} · {property?.name} · {daysOld(ticket.createdAt)}
                      </div>
                      <select
                        value={ticket.status}
                        onChange={(e) => moveTicket(ticket.id, e.target.value as TicketStatus)}
                        className="mt-2.5 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.status} value={c.status}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </Card>
                  );
                })}
                {colTickets.length === 0 && (
                  <div className="px-2 py-6 text-center text-xs text-slate-400">
                    No tickets
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
