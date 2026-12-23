import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Sparkles } from 'lucide-react';
import type { AppLanguage, Appointment, Business, Customer, FollowupRecord, InventoryItem, OrderRecord } from '../../types/domain.ts';
import { buildAiWorkspaceContext, fetchAiInsights } from '../../services/aiService.ts';
import { incrementBusinessAiUsage } from '../../services/firestoreService.ts';
import { formatInr, StatusNotice } from '../common/UiPrimitives.tsx';

const COLORS = ['#0b1c36', '#0891b2', '#64748b', '#cbd5e1'];

export function AnalyticsView({
  business,
  aiLanguage,
  customers,
  appointments,
  orders,
  inventory,
  followups,
}: {
  business: Business;
  aiLanguage: AppLanguage;
  customers: Customer[];
  appointments: Appointment[];
  orders: OrderRecord[];
  inventory: InventoryItem[];
  followups: FollowupRecord[];
}) {
  const [insights, setInsights] = useState<{ summary: string; actions: string[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const segmentData = ['new', 'regular', 'inactive', 'enquiry'].map((seg) => ({
    name: seg.charAt(0).toUpperCase() + seg.slice(1),
    value: customers.filter((c) => c.segment === seg).length,
  }));

  const apptStatusData = ['pending', 'confirmed', 'completed', 'cancelled'].map((s) => ({
    name: s.charAt(0).toUpperCase() + s.slice(1),
    count: appointments.filter((a) => a.status === s).length,
  }));

  const completedFollowups = followups.filter((f) => f.status === 'completed').length;
  const followupRate = followups.length > 0 ? Math.round((completedFollowups / followups.length) * 100) : 0;
  const repeatCustomers = customers.filter((c) => (c.totalVisits || 0) >= 2).length;
  const repeatRate = customers.length > 0 ? Math.round((repeatCustomers / customers.length) * 100) : 0;
  const totalRevenue = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + (o.totalAmount || 0), 0);

  const runInsights = async () => {
    setLoading(true);
    setError('');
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
      const res = await fetchAiInsights({ aiLanguage, workspace });
      setInsights(res);
      await incrementBusinessAiUsage(business.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate insights.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Business Analytics</h1>
          <p className="text-sm text-slate-500">Real metrics derived strictly from your saved Firestore records.</p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={runInsights}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] disabled:opacity-60 whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4" />
          {loading ? 'Analyzing...' : 'Generate AI Insights'}
        </button>
      </div>

      {error && <StatusNotice type="error" message={error} onDismiss={() => setError('')} />}

      {insights && (
        <div className="bg-cyan-50/40 border border-cyan-200 rounded-xl p-6 space-y-3">
          <p className="text-xs font-semibold text-[#0891b2]">Grounded Gemini Summary</p>
          <p className="text-sm text-[#0b1c36] leading-relaxed">{insights.summary}</p>
          <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
            {insights.actions.map((act, i) => (
              <li key={i}>{act}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">Repeat Customer Rate</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36]">{repeatRate}%</p>
          <p className="text-xs text-slate-500 mt-1">{repeatCustomers} of {customers.length} customers</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">Follow-up Completion</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36]">{followupRate}%</p>
          <p className="text-xs text-slate-500 mt-1">{completedFollowups} of {followups.length} completed</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500 mb-1">Non-Cancelled Order Revenue</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0b1c36]">{formatInr(totalRevenue)}</p>
          <p className="text-xs text-slate-500 mt-1">{orders.length} total orders</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0b1c36] mb-4">Customer Segments</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={segmentData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={86} label>
                  {segmentData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#0b1c36] mb-4">Appointments by Status</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={apptStatusData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0891b2" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
