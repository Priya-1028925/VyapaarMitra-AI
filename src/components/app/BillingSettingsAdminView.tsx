import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import type {
  AppLanguage,
  BillingRecord,
  Business,
  BusinessMember,
  DemoRequestRecord,
  IndustryCategory,
  ModuleId,
  PlanId,
  UserProfile,
} from '../../types/domain.ts';
import { INDUSTRY_LABELS, LANGUAGE_LABELS, PLANS } from '../../types/domain.ts';
import {
  adminListAllBusinesses,
  adminListDemoRequests,
  adminListUsers,
  adminUpdateDemoRequestStatus,
  createTestBillingRecord,
  updateBusinessSettings,
  updateBusinessSubscription,
} from '../../services/firestoreService.ts';
import { createRazorpayOrder, getBillingStatus, verifyRazorpayPayment } from '../../services/aiService.ts';
import { ConfirmDialog, formatInr, StatusNotice } from '../common/UiPrimitives.tsx';

// ==================== BILLING ====================
export function BillingView({
  business,
  uid,
  billingRecords,
  onRefresh,
}: {
  business: Business;
  uid: string;
  billingRecords: BillingRecord[];
  onRefresh: () => Promise<void>;
}) {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [rzpStatus, setRzpStatus] = useState<{ configured: boolean; mode: string; message: string } | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  useEffect(() => {
    getBillingStatus()
      .then((res) => setRzpStatus(res))
      .catch(() => setRzpStatus({ configured: false, mode: 'test', message: 'Running in sandbox Test Mode.' }));
  }, []);

  const currentPlan = PLANS.find((p) => p.id === business.planId) || PLANS[0];

  const handlePlanSelect = async (planId: PlanId) => {
    setBusyPlan(planId);
    setNotice(null);
    try {
      const order = await createRazorpayOrder({
        businessId: business.id,
        planId,
        billingCycle: cycle,
      });
      const verify = await verifyRazorpayPayment({
        orderId: order.orderId,
        paymentId: `pay_test_${Date.now()}`,
      });
      if (!verify.verified) {
        throw new Error(verify.error || 'Payment verification failed');
      }
      await createTestBillingRecord(business.id, uid, {
        planId,
        amountInr: order.amountInr,
        status: 'test_paid',
        razorpayOrderId: order.orderId,
        description: `${planId.toUpperCase()} (${cycle}) — Test Mode checkout`,
      });
      await updateBusinessSubscription(business.id, planId, 'active');
      setNotice({
        type: 'success',
        message: `Switched to ${planId.toUpperCase()} in Test Mode (order ${order.orderId}). No live card was charged.`,
      });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Unable to switch plan.' });
    } finally {
      setBusyPlan(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Subscription & Billing</h1>
        <p className="text-sm text-slate-500">Manage plan entitlements, usage tracking, invoices, and Razorpay Test Mode checkout.</p>
      </div>

      {rzpStatus && (
        <StatusNotice
          type={rzpStatus.configured ? 'success' : 'info'}
          message={rzpStatus.message}
        />
      )}
      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Current Plan</p>
          <p className="text-2xl font-bold text-[#0b1c36] mt-1">{currentPlan.name}</p>
          <p className="text-xs text-slate-500 mt-1 capitalize">Status: {business.subscriptionStatus}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Customer Records Usage</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36] mt-1">
            {business.usageCustomerCount} / {currentPlan.maxCustomers}
          </p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-[#0891b2]"
              style={{ width: `${Math.min(100, (business.usageCustomerCount / currentPlan.maxCustomers) * 100)}%` }}
            />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">AI Assistant Requests</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36] mt-1">
            {business.usageAiCount} / {currentPlan.maxAiRequests}
          </p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-[#0b1c36]"
              style={{ width: `${Math.min(100, (business.usageAiCount / currentPlan.maxAiRequests) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#0b1c36]">Available Plans</h2>
        <div className="inline-flex gap-1 p-1 bg-slate-100 rounded-lg">
          <button type="button" onClick={() => setCycle('monthly')} className={`px-3 py-1 text-xs font-medium rounded-md ${cycle === 'monthly' ? 'bg-white text-[#0b1c36] shadow-sm' : 'text-slate-600'}`}>Monthly</button>
          <button type="button" onClick={() => setCycle('yearly')} className={`px-3 py-1 text-xs font-medium rounded-md ${cycle === 'yearly' ? 'bg-white text-[#0b1c36] shadow-sm' : 'text-slate-600'}`}>Yearly</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {PLANS.map((plan) => {
          const isCurrent = plan.id === business.planId;
          const price = cycle === 'yearly' ? plan.priceYearlyInr : plan.priceMonthlyInr;
          return (
            <div key={plan.id} className={`bg-white border rounded-xl p-5 flex flex-col justify-between ${isCurrent ? 'border-[#0891b2]' : 'border-slate-200'}`}>
              <div>
                <p className="text-sm font-semibold text-[#0b1c36]">{plan.name}</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36] mt-1">
                  {formatInr(price)}
                  <span className="text-xs font-sans font-normal text-slate-500"> / {cycle === 'yearly' ? 'yr' : 'mo'}</span>
                </p>
                <p className="text-xs text-slate-500 mt-2">{plan.maxCustomers} customers · {plan.maxAiRequests} AI calls</p>
              </div>
              <button
                type="button"
                disabled={isCurrent || busyPlan === plan.id}
                onClick={() => handlePlanSelect(plan.id)}
                className="mt-4 w-full py-2 text-xs font-semibold rounded-lg border border-slate-300 text-[#0b1c36] hover:border-[#0b1c36] disabled:opacity-50"
              >
                {isCurrent ? 'Current Plan' : busyPlan === plan.id ? 'Processing...' : `Select ${plan.name} (Test)`}
              </button>
            </div>
          );
        })}
      </div>

      {business.subscriptionStatus !== 'cancelled' && business.planId !== 'free' && (
        <div>
          <button type="button" onClick={() => setCancelOpen(true)} className="text-xs text-red-600 hover:underline">
            Cancel subscription
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-[#0b1c36]">Billing History</h3>
        </div>
        {billingRecords.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No billing transactions yet.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Description</th>
                <th className="py-2.5 px-4">Order ID</th>
                <th className="py-2.5 px-4">Mode · Status</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {billingRecords.map((b) => (
                <tr key={b.id}>
                  <td className="py-2.5 px-4 text-slate-800">{b.description}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{b.razorpayOrderId || '—'}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 uppercase">{b.mode} · {b.status}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatInr(b.amountInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel subscription?"
        description="Your workspace will move to cancelled status and revert to the Free plan limits at the end of the cycle."
        confirmLabel="Cancel Subscription"
        destructive
        onConfirm={async () => {
          await updateBusinessSubscription(business.id, 'free', 'cancelled');
          await createTestBillingRecord(business.id, uid, {
            planId: business.planId,
            amountInr: 0,
            status: 'cancelled',
            description: 'Subscription cancelled by owner',
          });
          setCancelOpen(false);
          setNotice({ type: 'info', message: 'Subscription marked as cancelled.' });
          await onRefresh();
        }}
        onCancel={() => setCancelOpen(false)}
      />
    </div>
  );
}

// ==================== SETTINGS ====================
const ALL_MODULES: Array<{ id: ModuleId; label: string }> = [
  { id: 'customers', label: 'Customer CRM' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'orders', label: 'Orders' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'followups', label: 'Follow-ups' },
  { id: 'ai_assistant', label: 'AI Assistant' },
  { id: 'marketing', label: 'AI Marketing' },
  { id: 'analytics', label: 'Analytics' },
];

export function SettingsView({
  business,
  members,
  uiLanguage,
  setUiLanguage,
  aiLanguage,
  setAiLanguage,
  onRefresh,
  exportPayload,
}: {
  business: Business;
  members: BusinessMember[];
  uiLanguage: AppLanguage;
  setUiLanguage: (l: AppLanguage) => void;
  aiLanguage: AppLanguage;
  setAiLanguage: (l: AppLanguage) => void;
  onRefresh: () => Promise<void>;
  exportPayload: Record<string, unknown>;
}) {
  const [name, setName] = useState(business.name);
  const [city, setCity] = useState(business.city);
  const [phone, setPhone] = useState(business.phone || '');
  const [gstNumber, setGstNumber] = useState(business.gstNumber || '');
  const [category, setCategory] = useState<IndustryCategory>(business.category);
  const [modules, setModules] = useState<ModuleId[]>(business.enabledModules);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const toggleMod = (id: ModuleId) => {
    setModules((prev) =>
      prev.includes(id)
        ? prev.length > 1 ? prev.filter((m) => m !== id) : prev
        : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      await updateBusinessSettings(business.id, {
        name,
        city,
        phone,
        gstNumber,
        category,
        enabledModules: modules,
        uiLanguage,
        aiLanguage,
      });
      setNotice({ type: 'success', message: 'Workspace settings saved.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.name.toLowerCase().replace(/\s+/g, '-')}-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Account Settings</h1>
        <p className="text-sm text-slate-500">Configure business details, independent languages, active modules, and data export.</p>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Business name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as IndustryCategory)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              {(Object.keys(INDUSTRY_LABELS) as IndustryCategory[]).map((k) => (
                <option key={k} value={k}>{INDUSTRY_LABELS[k]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
            <input required value={city} onChange={(e) => setCity(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">GST Number (optional)</label>
            <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} maxLength={20} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Interface Language</label>
            <select value={uiLanguage} onChange={(e) => setUiLanguage(e.target.value as AppLanguage)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((k) => (
                <option key={k} value={k}>{LANGUAGE_LABELS[k]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">AI Conversation Language</label>
            <select value={aiLanguage} onChange={(e) => setAiLanguage(e.target.value as AppLanguage)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((k) => (
                <option key={k} value={k}>{LANGUAGE_LABELS[k]}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-600 mb-2">Active Workspace Modules</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_MODULES.map((m) => (
              <label key={m.id} className="flex items-center gap-2 text-sm text-slate-700 border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
                <input type="checkbox" checked={modules.includes(m.id)} onChange={() => toggleMod(m.id)} className="accent-[#0891b2]" />
                <span className="truncate">{m.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <button type="submit" disabled={busy} className="px-5 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] disabled:opacity-60">
            {busy ? 'Saving...' : 'Save Settings'}
          </button>
          <button type="button" onClick={handleExport} className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 text-slate-700 text-sm rounded-lg hover:bg-slate-50">
            <Download className="w-4 h-4" /> Export Workspace JSON
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#0b1c36] mb-3">Workspace Members & Roles</h2>
        <div className="divide-y divide-slate-100">
          {members.map((m) => (
            <div key={m.id} className="py-2.5 flex items-center justify-between text-sm">
              <div>
                <p className="font-medium text-slate-900">{m.displayName}</p>
                <p className="text-xs text-slate-500">{m.email}</p>
              </div>
              <span className="text-xs font-medium capitalize text-slate-600">{m.role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ==================== OWNER-ONLY PLATFORM ADMIN ====================
export function AdminView() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [requests, setRequests] = useState<DemoRequestRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [b, r, u] = await Promise.all([
        adminListAllBusinesses(),
        adminListDemoRequests(),
        adminListUsers(),
      ]);
      setBusinesses(b);
      setRequests(r);
      setUsers(u);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load platform admin records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading platform administration data...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Platform Administration</h1>
        <p className="text-sm text-slate-500">Owner-only view across businesses, users, usage, plans, and demo/support leads.</p>
      </div>

      {error && <StatusNotice type="error" message={error} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Workspaces</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36] mt-1">{businesses.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36] mt-1">{users.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Demo & Support Requests</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36] mt-1">{requests.length}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-[#0b1c36]">Registered Businesses</h2>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              <th className="py-2.5 px-4">Business</th>
              <th className="py-2.5 px-4">Industry · City</th>
              <th className="py-2.5 px-4">Plan · Status</th>
              <th className="py-2.5 px-4 text-right">AI / Customers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {businesses.map((b) => (
              <tr key={b.id}>
                <td className="py-2.5 px-4 font-medium text-slate-900">{b.name}</td>
                <td className="py-2.5 px-4 text-slate-600 capitalize">{b.category} · {b.city}</td>
                <td className="py-2.5 px-4 text-slate-600 capitalize">{b.planId} · {b.subscriptionStatus}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">{b.usageAiCount} / {b.usageCustomerCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-[#0b1c36]">Demo & Contact Requests</h2>
        </div>
        {requests.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">No demo or support requests yet.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Lead</th>
                <th className="py-2.5 px-4">Type · Industry · Lang</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-4">
                    <p className="font-medium text-slate-900">{r.name}</p>
                    <p className="text-xs text-slate-500">{r.email}{r.phone ? ` · ${r.phone}` : ''}</p>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600 capitalize">
                    {r.requestType} · {r.industry} · {r.preferredLanguage}
                  </td>
                  <td className="py-2.5 px-4 text-xs capitalize text-slate-700">{r.status}</td>
                  <td className="py-2.5 px-4 text-right">
                    <select
                      value={r.status}
                      onChange={async (e) => {
                        await adminUpdateDemoRequestStatus(r.id, e.target.value as DemoRequestRecord['status']);
                        await load();
                      }}
                      className="border border-slate-200 rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
