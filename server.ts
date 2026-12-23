import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client (server-side only)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const LANG_NAME: Record<'en' | 'hi' | 'te', string> = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  te: 'Telugu (Telugu script)',
};

const PlanIdSchema = z.enum(['free', 'starter', 'growth', 'pro']);
const LangSchema = z.enum(['en', 'hi', 'te']);

const PLAN_PRICES_INR: Record<string, { monthly: number; yearly: number; name: string }> = {
  free: { monthly: 0, yearly: 0, name: 'Free' },
  starter: { monthly: 299, yearly: 2990, name: 'Starter' },
  growth: { monthly: 699, yearly: 6990, name: 'Growth' },
  pro: { monthly: 1499, yearly: 14990, name: 'Business Pro' },
};

const WorkspaceContextSchema = z.object({
  businessName: z.string().max(120).default('My Business'),
  category: z.string().max(40).default('other'),
  city: z.string().max(80).default('India'),
  customers: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().max(120),
        phone: z.string().max(24).optional(),
        segment: z.string().max(20).optional(),
        totalVisits: z.number().optional(),
        totalSpent: z.number().optional(),
        consentWhatsapp: z.boolean().optional(),
        preferredLanguage: z.string().max(10).optional(),
        lastInteraction: z.string().max(300).optional(),
      })
    )
    .max(200)
    .default([]),
  appointments: z
    .array(
      z.object({
        customerName: z.string().max(120),
        serviceName: z.string().max(120),
        scheduledDate: z.string().max(12),
        scheduledTime: z.string().max(8),
        amount: z.number().optional(),
        status: z.string().max(20),
      })
    )
    .max(200)
    .default([]),
  orders: z
    .array(
      z.object({
        customerName: z.string().max(120),
        itemsSummary: z.string().max(300),
        totalAmount: z.number(),
        status: z.string().max(20),
      })
    )
    .max(200)
    .default([]),
  inventory: z
    .array(
      z.object({
        sku: z.string().max(40),
        name: z.string().max(120),
        quantity: z.number(),
        reorderLevel: z.number(),
        unitPrice: z.number(),
      })
    )
    .max(200)
    .default([]),
  followups: z
    .array(
      z.object({
        customerName: z.string().max(120),
        reason: z.string().max(200),
        dueDate: z.string().max(12),
        status: z.string().max(20),
      })
    )
    .max(200)
    .default([]),
});

const AssistantRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  aiLanguage: LangSchema.default('en'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(2000),
      })
    )
    .max(12)
    .default([]),
  workspace: WorkspaceContextSchema,
});

const FollowupDraftSchema = z.object({
  businessName: z.string().min(1).max(120),
  category: z.string().max(40).default('other'),
  customerName: z.string().min(1).max(120),
  reason: z.string().min(1).max(200),
  language: LangSchema.default('en'),
  tone: z.enum(['warm', 'professional', 'festive']).default('warm'),
  lastInteraction: z.string().max(300).optional(),
});

const MarketingSchema = z.object({
  businessName: z.string().min(1).max(120),
  category: z.string().max(40).default('other'),
  city: z.string().max(80).default('India'),
  campaignType: z.enum(['whatsapp', 'instagram', 'offer', 'festival']),
  audience: z.string().min(1).max(120),
  offerDetails: z.string().min(1).max(400),
  language: LangSchema.default('en'),
});

const InsightsSchema = z.object({
  aiLanguage: LangSchema.default('en'),
  workspace: WorkspaceContextSchema,
});

function computeBusinessSummary(workspace: z.infer<typeof WorkspaceContextSchema>) {
  const today = new Date().toISOString().slice(0, 10);
  const repeatCustomers = workspace.customers.filter((c) => (c.totalVisits ?? 0) >= 2).length;
  const inactiveCustomers = workspace.customers.filter((c) => c.segment === 'inactive').length;
  const enquiries = workspace.customers.filter((c) => c.segment === 'enquiry').length;
  const todayAppointments = workspace.appointments.filter((a) => a.scheduledDate === today);
  const pendingAppointments = workspace.appointments.filter((a) => a.status === 'pending').length;
  const orderRevenue = workspace.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const lowStockItems = workspace.inventory.filter((i) => i.quantity <= i.reorderLevel);
  const pendingFollowups = workspace.followups.filter((f) => f.status === 'pending' || f.status === 'approved');
  return {
    businessName: workspace.businessName,
    category: workspace.category,
    city: workspace.city,
    date: today,
    totalCustomers: workspace.customers.length,
    repeatCustomers,
    inactiveCustomers,
    newEnquiries: enquiries,
    totalAppointments: workspace.appointments.length,
    todayAppointmentsCount: todayAppointments.length,
    pendingAppointmentsCount: pendingAppointments,
    totalOrders: workspace.orders.length,
    totalOrderRevenueInr: Math.round(orderRevenue),
    inventoryCount: workspace.inventory.length,
    lowStockCount: lowStockItems.length,
    pendingFollowupsCount: pendingFollowups.length,
  };
}

function getAiErrorStatus(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 502,
      message: 'Please verify your Gemini API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI usage limit reached. Please retry shortly or check quota in Settings > Secrets.',
    };
  }
  return { status: 502, message: `AI request failed: ${raw.slice(0, 180)}` };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (avoid X-Frame-Options because app runs in iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    });
  });

  // ---------- AI Business Assistant (with Function Calling + Human Confirmation) ----------
  app.post('/api/ai/assistant', async (req, res) => {
    const parsed = AssistantRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request payload', details: parsed.error.flatten() });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { message, aiLanguage, history, workspace } = parsed.data;
    const summary = computeBusinessSummary(workspace);

    const tools = [
      {
        type: 'function' as const,
        name: 'get_business_summary',
        description: 'Return real counts and INR totals from the authenticated business workspace. Never fabricate numbers.',
        parameters: { type: 'object', properties: {} },
      },
      {
        type: 'function' as const,
        name: 'list_low_stock_items',
        description: 'List inventory items currently at or below reorder level.',
        parameters: { type: 'object', properties: {} },
      },
      {
        type: 'function' as const,
        name: 'list_customers_for_followup',
        description: 'List inactive customers or enquiries eligible for follow-up based on consent.',
        parameters: { type: 'object', properties: {} },
      },
      {
        type: 'function' as const,
        name: 'propose_followup_draft',
        description: 'Propose a customer follow-up draft for explicit owner confirmation before saving.',
        parameters: {
          type: 'object',
          properties: {
            customerName: { type: 'string' },
            reason: { type: 'string' },
            draftMessage: { type: 'string' },
            channel: { type: 'string', enum: ['whatsapp', 'sms', 'call'] },
          },
          required: ['customerName', 'reason', 'draftMessage', 'channel'],
        },
      },
      {
        type: 'function' as const,
        name: 'propose_appointment',
        description: 'Propose a new appointment record for explicit owner confirmation before saving.',
        parameters: {
          type: 'object',
          properties: {
            customerName: { type: 'string' },
            serviceName: { type: 'string' },
            scheduledDate: { type: 'string', description: 'YYYY-MM-DD' },
            scheduledTime: { type: 'string', description: 'HH:mm 24-hour' },
            amount: { type: 'number' },
          },
          required: ['customerName', 'serviceName', 'scheduledDate', 'scheduledTime', 'amount'],
        },
      },
      {
        type: 'function' as const,
        name: 'propose_campaign',
        description: 'Propose a marketing campaign draft for explicit owner confirmation before saving.',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            campaignType: { type: 'string', enum: ['whatsapp', 'instagram', 'offer', 'festival'] },
            audience: { type: 'string' },
            content: { type: 'string' },
          },
          required: ['title', 'campaignType', 'audience', 'content'],
        },
      },
    ];

    const systemInstruction = [
      `You are VyapaarMitra AI, a concise, practical business assistant for "${workspace.businessName}" (${workspace.category} in ${workspace.city}, India).`,
      `Always respond strictly in ${LANG_NAME[aiLanguage]}.`,
      'Ground every figure strictly in the workspace summary or tool outputs. NEVER fabricate customers, appointments, orders, revenue, or inventory counts.',
      'If the user asks to create a follow-up, appointment, or campaign, call the corresponding propose_* tool so the user can review and confirm before saving.',
      'Be honest when a requested record is absent or empty. Format answers cleanly in short paragraphs or simple bullet points without unnecessary jargon.',
      `Current workspace snapshot: ${JSON.stringify(summary)}`,
    ].join('\n');

    const proposedActions: Array<{
      id: string;
      type: 'create_followup' | 'create_appointment' | 'save_campaign';
      title: string;
      summary: string;
      payload: Record<string, unknown>;
    }> = [];

    const historyText = history
      .slice(-6)
      .map((h) => `${h.role === 'user' ? 'Owner' : 'Assistant'}: ${h.text}`)
      .join('\n');
    const promptInput = historyText ? `${historyText}\nOwner: ${message}` : message;

    try {
      const interaction1 = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: promptInput,
        tools,
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> => step.type === 'function_call'
      );

      if (functionCalls.length === 0) {
        res.json({
          reply: interaction1.output_text || 'I could not generate a response. Please rephrase your request.',
          proposedActions: [],
          toolsUsed: [],
        });
        return;
      }

      const toolsUsed: string[] = [];
      const resultSteps = functionCalls.map((call) => {
        toolsUsed.push(call.name);
        const args = (call.arguments ?? {}) as Record<string, unknown>;
        let output: Record<string, unknown> = { status: 'ok' };

        if (call.name === 'get_business_summary') {
          output = summary;
        } else if (call.name === 'list_low_stock_items') {
          const items = workspace.inventory.filter((i) => i.quantity <= i.reorderLevel);
          output = { count: items.length, items: items.slice(0, 15) };
        } else if (call.name === 'list_customers_for_followup') {
          const eligible = workspace.customers.filter(
            (c) => (c.segment === 'inactive' || c.segment === 'enquiry') && c.consentWhatsapp !== false
          );
          output = { count: eligible.length, customers: eligible.slice(0, 15) };
        } else if (call.name === 'propose_followup_draft') {
          const id = crypto.randomUUID();
          proposedActions.push({
            id,
            type: 'create_followup',
            title: `Follow-up: ${String(args.customerName || 'Customer')}`,
            summary: String(args.reason || 'Customer check-in'),
            payload: {
              customerName: String(args.customerName || 'Customer').slice(0, 120),
              reason: String(args.reason || 'Follow-up').slice(0, 200),
              draftMessage: String(args.draftMessage || '').slice(0, 2000),
              channel: ['whatsapp', 'sms', 'call'].includes(String(args.channel)) ? String(args.channel) : 'whatsapp',
              language: aiLanguage,
              dueDate: new Date().toISOString().slice(0, 10),
            },
          });
          output = { status: 'pending_owner_confirmation', actionId: id };
        } else if (call.name === 'propose_appointment') {
          const id = crypto.randomUUID();
          const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(args.scheduledDate))
            ? String(args.scheduledDate)
            : new Date().toISOString().slice(0, 10);
          const timeStr = /^\d{2}:\d{2}$/.test(String(args.scheduledTime))
            ? String(args.scheduledTime)
            : '11:00';
          proposedActions.push({
            id,
            type: 'create_appointment',
            title: `Appointment: ${String(args.customerName || 'Customer')}`,
            summary: `${String(args.serviceName || 'Service')} on ${dateStr} at ${timeStr}`,
            payload: {
              customerName: String(args.customerName || 'Customer').slice(0, 120),
              serviceName: String(args.serviceName || 'Consultation').slice(0, 120),
              scheduledDate: dateStr,
              scheduledTime: timeStr,
              durationMinutes: 45,
              amount: Math.max(0, Number(args.amount) || 0),
            },
          });
          output = { status: 'pending_owner_confirmation', actionId: id };
        } else if (call.name === 'propose_campaign') {
          const id = crypto.randomUUID();
          proposedActions.push({
            id,
            type: 'save_campaign',
            title: `Campaign: ${String(args.title || 'New Offer')}`,
            summary: String(args.audience || 'All opted-in customers'),
            payload: {
              title: String(args.title || 'Promotional Offer').slice(0, 120),
              campaignType: ['whatsapp', 'instagram', 'offer', 'festival'].includes(String(args.campaignType))
                ? String(args.campaignType)
                : 'offer',
              audience: String(args.audience || 'Regular customers').slice(0, 80),
              content: String(args.content || '').slice(0, 3000),
              language: aiLanguage,
            },
          });
          output = { status: 'pending_owner_confirmation', actionId: id };
        }

        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(output),
        };
      });

      const interaction2 = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: [
          { type: 'user_input', content: [{ type: 'text', text: promptInput }] },
          ...(interaction1.steps ?? []),
          ...resultSteps,
        ],
        tools,
        store: false,
      });

      res.json({
        reply:
          interaction2.output_text ||
          (proposedActions.length > 0
            ? 'Please review the proposed action below and click Confirm to save it to your workspace.'
            : 'Done.'),
        proposedActions,
        toolsUsed,
      });
    } catch (err) {
      const info = getAiErrorStatus(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // ---------- Follow-up WhatsApp Draft Generator ----------
  app.post('/api/ai/followup-draft', async (req, res) => {
    const parsed = FollowupDraftSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid follow-up input' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    const { businessName, category, customerName, reason, language, tone, lastInteraction } = parsed.data;
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `Write a single short, natural WhatsApp message in ${LANG_NAME[language]} from "${businessName}" (${category}). Keep it respectful, warm, and ready to review before manual sending. Return ONLY the message text with no quotes or preamble. Maximum 90 words.`,
        input: `Customer name: ${customerName}\nReason for follow-up: ${reason}\nTone: ${tone}\nLast interaction: ${lastInteraction || 'Not recorded'}`,
        store: false,
      });
      res.json({ draft: (interaction.output_text || '').trim() });
    } catch (err) {
      const info = getAiErrorStatus(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // ---------- AI Marketing Campaign Generator ----------
  app.post('/api/ai/marketing', async (req, res) => {
    const parsed = MarketingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid marketing request' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    const { businessName, category, city, campaignType, audience, offerDetails, language } = parsed.data;
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `Create practical marketing copy in ${LANG_NAME[language]} for an Indian small business ("${businessName}", ${category}, ${city}). Never invent fake discounts or terms beyond what the owner provided.`,
        input: `Format: ${campaignType}\nTarget audience: ${audience}\nOffer details: ${offerDetails}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              content: { type: 'string' },
              ctaLine: { type: 'string' },
            },
            required: ['title', 'content', 'ctaLine'],
          },
        },
        store: false,
      });
      const jsonText = interaction.output_text?.trim() || '{}';
      const result = JSON.parse(jsonText);
      res.json(result);
    } catch (err) {
      const info = getAiErrorStatus(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // ---------- Grounded Business Analytics Insights ----------
  app.post('/api/ai/insights', async (req, res) => {
    const parsed = InsightsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid analytics payload' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    const summary = computeBusinessSummary(parsed.data.workspace);
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `Analyze the exact business metrics provided and return 3 short, practical recommendations in ${LANG_NAME[parsed.data.aiLanguage]}. Do NOT fabricate any metric not present in the JSON.`,
        input: JSON.stringify(summary),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              actions: { type: 'array', items: { type: 'string' } },
            },
            required: ['summary', 'actions'],
          },
        },
        store: false,
      });
      res.json(JSON.parse(interaction.output_text?.trim() || '{"summary":"","actions":[]}'));
    } catch (err) {
      const info = getAiErrorStatus(err);
      res.status(info.status).json({ error: info.message });
    }
  });

  // ---------- Razorpay Billing Architecture (Test Mode Safe) ----------
  app.get('/api/billing/status', (_req, res) => {
    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const configured = Boolean(keyId && keySecret);
    const mode = keyId.startsWith('rzp_live_') ? 'live' : 'test';
    res.json({
      configured,
      mode,
      keyIdPublic: configured ? keyId : null,
      message: configured
        ? `Razorpay connected in ${mode} mode.`
        : 'Razorpay live/test merchant credentials are not configured yet. Running in sandbox Test Mode.',
    });
  });

  app.post('/api/billing/create-order', async (req, res) => {
    const schema = z.object({
      businessId: z.string().min(1).max(128),
      planId: PlanIdSchema,
      billingCycle: z.enum(['monthly', 'yearly']).default('monthly'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order request' });
      return;
    }
    const { businessId, planId, billingCycle } = parsed.data;
    const plan = PLAN_PRICES_INR[planId];
    const amountInr = billingCycle === 'yearly' ? plan.yearly : plan.monthly;
    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

    if (!keyId || !keySecret || amountInr === 0) {
      res.json({
        configured: false,
        mode: 'test',
        orderId: `order_test_${crypto.randomBytes(6).toString('hex')}`,
        amountPaise: amountInr * 100,
        amountInr,
        currency: 'INR',
        planId,
        businessId,
        note: 'Simulated Razorpay Test Mode order. No real money is charged.',
      });
      return;
    }

    try {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountInr * 100,
          currency: 'INR',
          receipt: `vm_${businessId.slice(0, 12)}_${Date.now()}`,
          notes: { businessId, planId, billingCycle },
        }),
      });
      if (!rzpRes.ok) {
        const text = await rzpRes.text();
        res.status(502).json({ error: `Razorpay API error: ${text.slice(0, 200)}` });
        return;
      }
      const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      res.json({
        configured: true,
        mode: keyId.startsWith('rzp_live_') ? 'live' : 'test',
        keyId,
        orderId: order.id,
        amountPaise: order.amount,
        amountInr,
        currency: order.currency,
        planId,
        businessId,
      });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to reach Razorpay' });
    }
  });

  app.post('/api/billing/verify-payment', (req, res) => {
    const schema = z.object({
      orderId: z.string().min(1).max(120),
      paymentId: z.string().min(1).max(120),
      signature: z.string().max(256).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ verified: false, error: 'Invalid verification payload' });
      return;
    }
    const { orderId, paymentId, signature } = parsed.data;
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    if (!keySecret || orderId.startsWith('order_test_')) {
      res.json({
        verified: true,
        mode: 'test',
        orderId,
        paymentId,
        note: 'Verified in sandbox Test Mode (awaiting merchant secret).',
      });
      return;
    }
    if (!signature) {
      res.status(400).json({ verified: false, error: 'Missing payment signature' });
      return;
    }
    const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
    const valid =
      expected.length === signature.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    res.status(valid ? 200 : 400).json({ verified: valid, mode: 'verified', orderId, paymentId });
  });

  app.post('/api/billing/webhook', (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    if (!webhookSecret) {
      res.status(501).json({ received: false, error: 'RAZORPAY_WEBHOOK_SECRET not configured' });
      return;
    }
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const expected = crypto.createHmac('sha256', webhookSecret).update(JSON.stringify(req.body)).digest('hex');
    if (!signature || expected.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
      res.status(401).json({ received: false, error: 'Invalid webhook signature' });
      return;
    }
    res.json({ received: true, event: req.body?.event || 'unknown' });
  });

  // Mount Vite in dev or static dist in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VyapaarMitra AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
