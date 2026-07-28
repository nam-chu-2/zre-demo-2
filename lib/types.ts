export type Urgency = "emergency" | "high" | "normal" | "low";
export type MessageCategory =
  | "maintenance"
  | "payment"
  | "complaint"
  | "lease"
  | "general";
export type TicketCategory =
  | "plumbing"
  | "electrical"
  | "hvac"
  | "appliance"
  | "general";
export type TicketPriority = "low" | "medium" | "high" | "emergency";
export type TicketStatus = "new" | "in_progress" | "scheduled" | "completed";
export type Channel = "email" | "sms" | "portal";
export type MessageStatus = "new" | "triaged" | "replied";

export interface Property {
  id: string;
  name: string;
  address: string;
  units: number;
}

export interface Tenant {
  id: string;
  name: string;
  unit: string;
  propertyId: string;
  email: string;
  phone: string;
  rentAmount: number;
  leaseEnd: string; // ISO date
}

export interface TriageResult {
  urgency: Urgency;
  category: MessageCategory;
  summary: string;
  suggestedReply: string;
}

export interface Message {
  id: string;
  tenantId: string;
  channel: Channel;
  subject?: string;
  body: string;
  receivedAt: string; // ISO datetime
  status: MessageStatus;
  triage?: TriageResult;
  reply?: string;
}

export interface Ticket {
  id: string;
  propertyId: string;
  tenantId: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string; // ISO datetime
  sourceMessageId?: string; // set when created by AI from an inbox message
}

export interface Transaction {
  id: string;
  propertyId: string;
  tenantId?: string;
  type: "income" | "expense";
  category:
    | "rent"
    | "late_fee"
    | "repair"
    | "landscaping"
    | "insurance"
    | "utilities";
  amount: number;
  date: string; // ISO date
  description: string;
}

export interface SeedData {
  properties: Property[];
  tenants: Tenant[];
  messages: Message[];
  tickets: Ticket[];
  transactions: Transaction[];
}
