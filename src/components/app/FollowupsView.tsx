import React, { useState } from 'react';
import { ExternalLink, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { AppLanguage, Business, Customer, FollowupChannel, FollowupRecord } from '../../types/domain.ts';
import { LANGUAGE_LABELS } from '../../types/domain.ts';
import {
  createFollowup,
  deleteFollowup,
  incrementBusinessAiUsage,
  updateFollowup,
} from '../../services/firestoreService.ts';
import { generateFollowupDraft } from '../../services/aiService.ts';
import { ConfirmDialog, StatusNotice } from '../common/UiPrimitives.tsx';

function sanitizePhoneForWa(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export function FollowupsView({
  business,
  uid,
  aiLanguage,
  customers,
  followups,
  onRefresh,
}: {
  business: Business;
  uid: string;
  aiLanguage: AppLanguage;
  customers: Customer[];
  followups: FollowupRecord[];
  onRefresh: () => Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FollowupRecord | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [reason, setReason] = useState('Inactive customer check-in');
  const [tone, setTone] = useState<'warm' | 'professional' | 'festive'>('warm');
  const [lang, setLang] = useState<AppLanguage>(aiLanguage);
  const [channel, setChannel] = useState<FollowupChannel>('whatsapp');
  const [dueDate, setDueDate] = useState(today);
  const [draftMessage, setDraftMessage] = useState('');

  const dueCustomers = customers.filter((c) => (c.segment === 'inactive' || c.segment === 'enquiry') && c.consentWhatsapp);

  const pickCustomer = (id: string) => {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustomerName(c.name);
      setCustomerPhone(c.phone);
      setLang(c.preferredLanguage || aiLanguage);
    }
  };

  const handleGenerate = async () => {
    if (!customerName.trim()) {
      setNotice({ type: 'error', message: 'Select or enter a customer name first.' });
      return;
    }
    setGenerating(true);
    setNotice(null);
    try {
      const matched = customers.find((c) => c.id === customerId);
      const draft = await generateFollowupDraft({
        businessName: business.name,
        category: business.category,
        customerName: customerName.trim(),
        reason: reason.trim(),
        language: lang,
        tone,
        lastInteraction: matched?.lastInteraction,
      });
      setDraftMessage(draft);
      await incrementBusinessAiUsage(business.id);
      setNotice({ type: 'success', message: 'Draft generated. Please review and edit before approving.' });
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Unable to generate draft.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !draftMessage.trim()) {
      setNotice({ type: 'error', message: 'Customer name and message draft are required.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await createFollowup(business.id, uid, {
        customerId: customerId || undefined,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        reason: reason.trim(),
        draftMessage: draftMessage.trim(),
        language: lang,
        channel,
        dueDate,
        status: 'pending',
        isDemo: false,
      });
      setShowForm(false);
      setDraftMessage('');
      setNotice({ type: 'success', message: 'Follow-up saved for review.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = async (f: FollowupRecord, status: FollowupRecord['status']) => {
    try {
      await updateFollowup(business.id, f.id, { status });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Status update failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Smart Follow-ups</h1>
          <p className="text-sm text-slate-500">
            Review and approve personalised drafts before manually opening WhatsApp. No automated spam is ever sent.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" /> New Follow-up
        </button>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      {dueCustomers.length > 0 && (
        <div className="bg-cyan-50/40 border border-cyan-200/80 rounded-xl p-4">
          <p className="text-xs font-medium text-[#0b1c36] mb-2">
            Eligible customers due for follow-up ({dueCustomers.length} opted in for WhatsApp)
          </p>
          <div className="flex flex-wrap gap-2">
            {dueCustomers.slice(0, 6).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  pickCustomer(c.id);
                  setReason(c.segment === 'enquiry' ? 'Respond to recent enquiry' : 'Re-engage inactive customer');
                  setShowForm(true);
                }}
                className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 hover:border-[#0891b2]"
              >
                {c.name} · {c.segment}
              </button>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <select value={customerId} onChange={(e) => pickCustomer(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              <option value="">Select CRM customer...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.consentWhatsapp ? 'WA opted-in' : 'No WA consent'})
                </option>
              ))}
            </select>
            <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone (+91 ...)" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Follow-up reason" className="sm:col-span-2 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <select value={lang} onChange={(e) => setLang(e.target.value as AppLanguage)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((l) => (
                <option key={l} value={l}>{LANGUAGE_LABELS[l]}</option>
              ))}
            </select>
            <select value={tone} onChange={(e) => setTone(e.target.value as 'warm' | 'professional' | 'festive')} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              <option value="warm">Warm tone</option>
              <option value="professional">Professional tone</option>
              <option value="festive">Festive tone</option>
            </select>
            <select value={channel} onChange={(e) => setChannel(e.target.value as FollowupChannel)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              <option value="whatsapp">WhatsApp (manual handoff)</option>
              <option value="sms">SMS draft</option>
              <option value="call">Phone call note</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-800" htmlFor="fup-msg">Message draft</label>
              <button
                type="button"
                disabled={generating}
                onClick={handleGenerate}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0891b2] hover:text-[#0b1c36] disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {generating ? 'Generating...' : 'Generate with Gemini'}
              </button>
            </div>
            <textarea
              id="fup-msg"
              required
              rows={4}
              maxLength={2000}
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder="Write or generate a personalised message draft..."
              className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891b2]"
            />
          </div>

          <div className="flex gap-3">
            <button type="submit" disabled={busy} className="px-5 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg">Save Follow-up</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-200 text-slate-700 text-sm rounded-lg">Cancel</button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {followups.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            No follow-ups queued yet.
          </div>
        ) : (
          followups.map((f) => {
            const waPhone = sanitizePhoneForWa(f.customerPhone);
            const waHref =
              waPhone && f.status === 'approved'
                ? `https://wa.me/${waPhone}?text=${encodeURIComponent(f.draftMessage)}`
                : null;
            return (
              <div key={f.id} className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-sm font-semibold text-[#0b1c36]">
                      {f.customerName}
                      {f.isDemo && <span className="text-xs text-slate-400 font-normal ml-2">(Sample)</span>}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {f.reason} · Due {f.dueDate} · {f.channel.toUpperCase()} · {LANGUAGE_LABELS[f.language]} ·{' '}
                      <span className="capitalize font-medium text-slate-700">{f.status}</span>
                    </p>
                  </div>
                  <button type="button" onClick={() => setDeleteTarget(f)} aria-label="Delete follow-up" className="text-slate-400 hover:text-red-600 p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm text-slate-700 bg-slate-50 border border-slate-100 rounded-lg p-3.5 leading-relaxed whitespace-pre-wrap">
                  {f.draftMessage}
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-4">
                  {f.status === 'pending' && (
                    <button type="button" onClick={() => updateStatus(f, 'approved')} className="px-3.5 py-1.5 bg-[#0b1c36] text-white text-xs font-medium rounded-lg hover:bg-[#13294b]">
                      Approve Draft
                    </button>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#0891b2] text-[#0891b2] text-xs font-medium rounded-lg hover:bg-cyan-50"
                    >
                      Open in WhatsApp <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {f.status !== 'completed' && (
                    <button type="button" onClick={() => updateStatus(f, 'completed')} className="px-3.5 py-1.5 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50">
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete follow-up draft?"
        description={`Remove follow-up draft for ${deleteTarget?.customerName}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteFollowup(business.id, deleteTarget.id);
          setDeleteTarget(null);
          await onRefresh();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
