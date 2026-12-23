import type { AppLanguage, Appointment, Customer, FollowupRecord, IndustryCategory, InventoryItem, OrderRecord } from '../types/domain.ts';

export interface WorkspaceAiContext {
  businessName: string;
  category: string;
  city: string;
  customers: Array<{
    id?: string;
    name: string;
    phone?: string;
    segment?: string;
    totalVisits?: number;
    totalSpent?: number;
    consentWhatsapp?: boolean;
    preferredLanguage?: string;
    lastInteraction?: string;
  }>;
  appointments: Array<{
    customerName: string;
    serviceName: string;
    scheduledDate: string;
    scheduledTime: string;
    amount?: number;
    status: string;
  }>;
  orders: Array<{
    customerName: string;
    itemsSummary: string;
    totalAmount: number;
    status: string;
  }>;
  inventory: Array<{
    sku: string;
    name: string;
    quantity: number;
    reorderLevel: number;
    unitPrice: number;
  }>;
  followups: Array<{
    customerName: string;
    reason: string;
    dueDate: string;
    status: string;
  }>;
}

export function buildAiWorkspaceContext(params: {
  businessName: string;
  category: string;
  city: string;
  customers: Customer[];
  appointments: Appointment[];
  orders: OrderRecord[];
  inventory: InventoryItem[];
  followups: FollowupRecord[];
}): WorkspaceAiContext {
  return {
    businessName: params.businessName,
    category: params.category,
    city: params.city,
    customers: params.customers.slice(0, 80).map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      segment: c.segment,
      totalVisits: c.totalVisits,
      totalSpent: c.totalSpent,
      consentWhatsapp: c.consentWhatsapp,
      preferredLanguage: c.preferredLanguage,
      lastInteraction: c.lastInteraction,
    })),
    appointments: params.appointments.slice(0, 80).map((a) => ({
      customerName: a.customerName,
      serviceName: a.serviceName,
      scheduledDate: a.scheduledDate,
      scheduledTime: a.scheduledTime,
      amount: a.amount,
      status: a.status,
    })),
    orders: params.orders.slice(0, 80).map((o) => ({
      customerName: o.customerName,
      itemsSummary: o.itemsSummary,
      totalAmount: o.totalAmount,
      status: o.status,
    })),
    inventory: params.inventory.slice(0, 80).map((i) => ({
      sku: i.sku,
      name: i.name,
      quantity: i.quantity,
      reorderLevel: i.reorderLevel,
      unitPrice: i.unitPrice,
    })),
    followups: params.followups.slice(0, 80).map((f) => ({
      customerName: f.customerName,
      reason: f.reason,
      dueDate: f.dueDate,
      status: f.status,
    })),
  };
}

export async function askAiAssistant(payload: {
  message: string;
  aiLanguage: AppLanguage;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  workspace: WorkspaceAiContext;
}) {
  const res = await fetch('/api/ai/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI Assistant request failed');
  return data as {
    reply: string;
    proposedActions: Array<{
      id: string;
      type: 'create_followup' | 'create_appointment' | 'save_campaign';
      title: string;
      summary: string;
      payload: Record<string, unknown>;
    }>;
    toolsUsed: string[];
  };
}

export async function generateFollowupDraft(payload: {
  businessName: string;
  category: IndustryCategory;
  customerName: string;
  reason: string;
  language: AppLanguage;
  tone: 'warm' | 'professional' | 'festive';
  lastInteraction?: string;
}): Promise<string> {
  const res = await fetch('/api/ai/followup-draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to generate draft');
  return data.draft;
}

export async function generateMarketingCampaign(payload: {
  businessName: string;
  category: IndustryCategory;
  city: string;
  campaignType: 'whatsapp' | 'instagram' | 'offer' | 'festival';
  audience: string;
  offerDetails: string;
  language: AppLanguage;
}): Promise<{ title: string; content: string; ctaLine: string }> {
  const res = await fetch('/api/ai/marketing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to generate campaign');
  return data;
}

export async function fetchAiInsights(payload: {
  aiLanguage: AppLanguage;
  workspace: WorkspaceAiContext;
}): Promise<{ summary: string; actions: string[] }> {
  const res = await fetch('/api/ai/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch AI insights');
  return data;
}

export async function getBillingStatus(): Promise<{
  configured: boolean;
  mode: 'test' | 'live';
  keyIdPublic: string | null;
  message: string;
}> {
  const res = await fetch('/api/billing/status');
  return res.json();
}

export async function createRazorpayOrder(payload: {
  businessId: string;
  planId: string;
  billingCycle: 'monthly' | 'yearly';
}) {
  const res = await fetch('/api/billing/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not create order');
  return data as {
    configured: boolean;
    mode: 'test' | 'live';
    keyId?: string;
    orderId: string;
    amountPaise: number;
    amountInr: number;
    currency: string;
    note?: string;
  };
}

export async function verifyRazorpayPayment(payload: {
  orderId: string;
  paymentId: string;
  signature?: string;
}) {
  const res = await fetch('/api/billing/verify-payment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json() as Promise<{ verified: boolean; mode: string; note?: string; error?: string }>;
}
