import React, { useState } from 'react';
import { Check, Send, X } from 'lucide-react';
import type {
  AppLanguage,
  Appointment,
  Business,
  Customer,
  FollowupRecord,
  InventoryItem,
  OrderRecord,
  ProposedAiAction,
} from '../../types/domain.ts';
import { LANGUAGE_LABELS } from '../../types/domain.ts';
import { askAiAssistant, buildAiWorkspaceContext } from '../../services/aiService.ts';
import {
  createAppointment,
  createCampaign,
  createFollowup,
  incrementBusinessAiUsage,
} from '../../services/firestoreService.ts';
import { StatusNotice } from '../common/UiPrimitives.tsx';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  toolsUsed?: string[];
}

export function AiAssistantView({
  business,
  uid,
  aiLanguage,
  setAiLanguage,
  customers,
  appointments,
  orders,
  inventory,
  followups,
  onRefresh,
}: {
  business: Business;
  uid: string;
  aiLanguage: AppLanguage;
  setAiLanguage: (l: AppLanguage) => void;
  customers: Customer[];
  appointments: Appointment[];
  orders: OrderRecord[];
  inventory: InventoryItem[];
  followups: FollowupRecord[];
  onRefresh: () => Promise<void>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text:
        aiLanguage === 'te'
          ? `నమస్తే! నేను మీ ${business.name} వ్యాపార సహాయకుడిని. కస్టమర్లు, అపాయింట్‌మెంట్లు, స్టాక్ లేదా ఫాలో-అప్ డ్రాఫ్ట్‌ల గురించి అడగండి.`
          : aiLanguage === 'hi'
          ? `नमस्ते! मैं ${business.name} के लिए आपका व्यवसाय सहायक हूँ। ग्राहक, अपॉइंटमेंट, स्टॉक या फ़ॉलो-अप ड्राफ़्ट के बारे में पूछें।`
          : `Hello! I am your VyapaarMitra AI assistant for ${business.name}. Ask about your real workspace data, low-stock items, or ask me to draft a follow-up, appointment, or campaign for your confirmation.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingActions, setPendingActions] = useState<ProposedAiAction[]>([]);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || sending) return;
    setNotice(null);
    const nextHistory = [...messages, { role: 'user' as const, text: clean }];
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    try {
      const workspace = buildAiWorkspaceContext({
        businessName: business.name,
        category: business.category,
        city: business.city,
        customers,
        appointments,
        orders,
        inventory,
        followups,
      });
      const result = await askAiAssistant({
        message: clean,
        aiLanguage,
        history: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        workspace,
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: result.reply, toolsUsed: result.toolsUsed },
      ]);
      if (result.proposedActions.length > 0) {
        setPendingActions((prev) => [...result.proposedActions, ...prev]);
      }
      await incrementBusinessAiUsage(business.id);
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to reach Gemini AI assistant.',
      });
    } finally {
      setSending(false);
    }
  };

  const confirmAction = async (action: ProposedAiAction) => {
    setConfirmingId(action.id);
    setNotice(null);
    try {
      const p = action.payload;
      if (action.type === 'create_followup') {
        await createFollowup(business.id, uid, {
          customerName: String(p.customerName || 'Customer'),
          reason: String(p.reason || 'Follow-up'),
          draftMessage: String(p.draftMessage || ''),
          channel: (p.channel as 'whatsapp' | 'sms' | 'call') || 'whatsapp',
          language: (p.language as AppLanguage) || aiLanguage,
          dueDate: String(p.dueDate || new Date().toISOString().slice(0, 10)),
          status: 'pending',
          isDemo: false,
        });
      } else if (action.type === 'create_appointment') {
        await createAppointment(business.id, uid, {
          customerName: String(p.customerName || 'Customer'),
          serviceName: String(p.serviceName || 'Consultation'),
          scheduledDate: String(p.scheduledDate || new Date().toISOString().slice(0, 10)),
          scheduledTime: String(p.scheduledTime || '11:00'),
          durationMinutes: Number(p.durationMinutes) || 45,
          amount: Number(p.amount) || 0,
          status: 'pending',
          isDemo: false,
        });
      } else if (action.type === 'save_campaign') {
        await createCampaign(business.id, uid, {
          title: String(p.title || 'Campaign Draft'),
          campaignType: (p.campaignType as 'whatsapp' | 'instagram' | 'offer' | 'festival') || 'offer',
          audience: String(p.audience || 'Regular customers'),
          content: String(p.content || ''),
          language: (p.language as AppLanguage) || aiLanguage,
          status: 'draft',
        });
      }
      setPendingActions((prev) => prev.filter((a) => a.id !== action.id));
      setNotice({ type: 'success', message: `Confirmed and saved: ${action.title}` });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Unable to save action.' });
    } finally {
      setConfirmingId(null);
    }
  };

  const quickPrompts = [
    'Summarize my business performance today using real numbers.',
    'Which inventory items are low on stock right now?',
    'List customers due for follow-up and draft a polite WhatsApp check-in.',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">AI Business Assistant</h1>
          <p className="text-sm text-slate-500">
            Grounded in your live workspace records via server-side Gemini function calling. All changes require your confirmation.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="assistant-lang" className="text-xs text-slate-600 whitespace-nowrap">
            AI Reply Language
          </label>
          <select
            id="assistant-lang"
            value={aiLanguage}
            onChange={(e) => setAiLanguage(e.target.value as AppLanguage)}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white focus:outline-none focus:border-[#0891b2]"
          >
            {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((l) => (
              <option key={l} value={l}>{LANGUAGE_LABELS[l]}</option>
            ))}
          </select>
        </div>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      {/* Confirmation Queue */}
      {pendingActions.length > 0 && (
        <div className="bg-cyan-50/50 border border-cyan-200 rounded-xl p-5 space-y-3">
          <p className="text-xs font-semibold text-[#0b1c36]">
            Proposed Actions Waiting for Your Confirmation ({pendingActions.length})
          </p>
          {pendingActions.map((action) => (
            <div key={action.id} className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0b1c36]">{action.title}</p>
                <p className="text-xs text-slate-600 mt-0.5">{action.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={confirmingId === action.id}
                  onClick={() => confirmAction(action)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0b1c36] text-white text-xs font-medium rounded-lg hover:bg-[#13294b] disabled:opacity-60"
                >
                  <Check className="w-3.5 h-3.5" /> Confirm & Save
                </button>
                <button
                  type="button"
                  onClick={() => setPendingActions((prev) => prev.filter((a) => a.id !== action.id))}
                  aria-label="Dismiss action"
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Chat Surface */}
      <div className="bg-white border border-slate-200 rounded-xl flex flex-col min-h-[460px] max-h-[600px]">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#0b1c36] text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                }`}
              >
                {m.text}
              </div>
              {m.toolsUsed && m.toolsUsed.length > 0 && (
                <p className="text-[11px] text-slate-400 mt-1 font-mono">
                  Checked: {m.toolsUsed.join(', ')}
                </p>
              )}
            </div>
          ))}
          {sending && (
            <div className="text-sm text-slate-500">Checking workspace records and generating reply...</div>
          )}
        </div>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={sending}
                onClick={() => sendPrompt(qp)}
                className="text-xs px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 hover:border-[#0891b2] hover:text-[#0b1c36] transition-colors"
              >
                {qp}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask in ${LANGUAGE_LABELS[aiLanguage]} or English...`}
              className="flex-1 border border-slate-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-[#0891b2]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="w-4 h-4" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
