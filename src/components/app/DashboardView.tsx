import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type {
  AppLanguage,
  Appointment,
  Business,
  Customer,
  FollowupRecord,
  InventoryItem,
  OrderRecord,
} from '../../types/domain.ts';
import { t } from '../../i18n/translations.ts';
import { formatInr } from '../common/UiPrimitives.tsx';

export function DashboardView({
  business,
  uiLanguage,
  customers,
  appointments,
  orders,
  inventory,
  followups,
  onNavigate,
  onSeedSample,
  seeding,
}: {
  business: Business;
  uiLanguage: AppLanguage;
  customers: Customer[];
  appointments: Appointment[];
  orders: OrderRecord[];
  inventory: InventoryItem[];
  followups: FollowupRecord[];
  onNavigate: (tab: string) => void;
  onSeedSample: () => void;
  seeding: boolean;
}) {
  const strings = t(uiLanguage);
  const today = new Date().toISOString().slice(0, 10);

  const enquiries = customers.filter((c) => c.segment === 'enquiry').length;
  const repeatCount = customers.filter((c) => (c.totalVisits || 0) >= 2).length;
  const repeatRate = customers.length > 0 ? Math.round((repeatCount / customers.length) * 100) : 0;
  const todayAppts = appointments.filter((a) => a.scheduledDate === today && a.status !== 'cancelled');
  const pendingFollowups = followups.filter((f) => f.status === 'pending' || f.status === 'approved');
  const revenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
  const lowStock = inventory.filter((i) => i.quantity <= i.reorderLevel);

  const chartData = [
    { name: 'Customers', count: customers.length },
    { name: 'Appointments', count: appointments.length },
    { name: 'Orders', count: orders.length },
    { name: 'Follow-ups', count: followups.length },
    { name: 'Inventory', count: inventory.length },
  ];

  const isEmpty =
    customers.length === 0 && appointments.length === 0 && orders.length === 0 && inventory.length === 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">{business.name}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {business.city} · Plan: <span className="capitalize">{business.planId}</span>
            {business.subscriptionStatus === 'trialing' && business.trialEndsAt
              ? ` · Trial ends ${business.trialEndsAt}`
              : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isEmpty && !business.sampleDataLoaded && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedSample}
              className="px-4 py-2 text-sm font-medium border border-[#0891b2] text-[#0891b2] rounded-lg hover:bg-cyan-50 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {seeding ? 'Loading...' : strings.labels.loadSampleData}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('ai_assistant')}
            className="px-4 py-2 text-sm font-medium bg-[#0b1c36] text-white rounded-lg hover:bg-[#13294b] transition-colors whitespace-nowrap"
          >
            Open AI Assistant
          </button>
        </div>
      </div>

      {/* Clean KPI Grid — Single Elevation, Tabular Numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: strings.kpi.totalCustomers, value: customers.length, sub: `${enquiries} enquiries`, tab: 'customers' },
          { label: strings.kpi.todayAppointments, value: todayAppts.length, sub: `${appointments.length} total`, tab: 'appointments' },
          { label: strings.kpi.pendingFollowups, value: pendingFollowups.length, sub: `${followups.length} total`, tab: 'followups' },
          { label: strings.kpi.ordersRevenue, value: formatInr(revenue), sub: `${orders.length} orders · ${repeatRate}% repeat`, tab: 'orders' },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.tab)}
            className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-[#0891b2] transition-colors"
          >
            <p className="text-xs text-slate-500 mb-2">{kpi.label}</p>
            <p className="text-2xl font-bold text-[#0b1c36] font-mono tabular-nums">{kpi.value}</p>
            <p className="text-xs text-slate-500 mt-1.5">{kpi.sub}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Activity Overview Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-[#0b1c36]">Workspace Activity Overview</h2>
            <span className="text-xs text-slate-500">Live Firestore counts</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#0b1c36" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Today's Action Queue */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <h2 className="text-base font-semibold text-[#0b1c36] mb-4">Priority Attention</h2>
          <div className="space-y-4 flex-1">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">Today&apos;s Appointments ({todayAppts.length})</p>
              {todayAppts.length === 0 ? (
                <p className="text-sm text-slate-500">No appointments scheduled for today.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
                  {todayAppts.slice(0, 3).map((a) => (
                    <li key={a.id} className="px-3 py-2 text-sm flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-800">{a.customerName}</span>
                      <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">{a.scheduledTime}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">Low Stock Alerts ({lowStock.length})</p>
              {lowStock.length === 0 ? (
                <p className="text-sm text-slate-500">All inventory items are above reorder level.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
                  {lowStock.slice(0, 3).map((i) => (
                    <li key={i.id} className="px-3 py-2 text-sm flex items-center justify-between gap-2">
                      <span className="truncate text-slate-800">{i.name}</span>
                      <span className="font-mono tabular-nums text-xs text-amber-700 shrink-0">
                        {i.quantity} / {i.reorderLevel} {i.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 mb-2">Retention Snapshot</p>
              <p className="text-sm text-slate-700">
                <span className="font-mono tabular-nums font-semibold text-[#0b1c36]">{repeatRate}%</span> of your{' '}
                <span className="font-mono tabular-nums">{customers.length}</span> customers have 2 or more visits.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
