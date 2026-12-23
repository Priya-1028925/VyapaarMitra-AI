import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Appointment, AppointmentStatus, Customer } from '../../types/domain.ts';
import { createAppointment, deleteAppointment, updateAppointment } from '../../services/firestoreService.ts';
import { ConfirmDialog, formatInr, StatusNotice } from '../common/UiPrimitives.tsx';

export function AppointmentsView({
  businessId,
  uid,
  appointments,
  customers,
  onRefresh,
}: {
  businessId: string;
  uid: string;
  appointments: Appointment[];
  customers: Customer[];
  onRefresh: () => Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const weekAhead = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const [viewMode, setViewMode] = useState<'all' | 'today' | 'week'>('all');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Appointment | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [staffName, setStaffName] = useState('');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [scheduledTime, setScheduledTime] = useState('11:00');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [amount, setAmount] = useState('800');
  const [notes, setNotes] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !serviceName.trim()) {
      setNotice({ type: 'error', message: 'Customer and service name are required.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const matched = customers.find((c) => c.name.toLowerCase() === customerName.trim().toLowerCase());
      await createAppointment(businessId, uid, {
        customerId: matched?.id,
        customerName: customerName.trim(),
        serviceName: serviceName.trim(),
        staffName: staffName.trim() || undefined,
        scheduledDate,
        scheduledTime,
        durationMinutes: Number(durationMinutes) || 45,
        amount: Number(amount) || 0,
        status: 'pending',
        notes: notes.trim() || undefined,
        isDemo: false,
      });
      setShowForm(false);
      setCustomerName('');
      setServiceName('');
      setNotes('');
      setNotice({ type: 'success', message: 'Appointment created.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Unable to save appointment.' });
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (appt: Appointment, nextStatus: AppointmentStatus) => {
    setBusy(true);
    setNotice(null);
    try {
      await updateAppointment(businessId, appt.id, { status: nextStatus });
      setNotice({ type: 'success', message: `Appointment marked as ${nextStatus}.` });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Status update failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteAppointment(businessId, deleteTarget.id);
      setDeleteTarget(null);
      setNotice({ type: 'success', message: 'Appointment deleted.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
    } finally {
      setBusy(false);
    }
  };

  const filtered = appointments.filter((a) => {
    if (viewMode === 'today') return a.scheduledDate === today;
    if (viewMode === 'week') return a.scheduledDate >= today && a.scheduledDate <= weekAhead;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Appointments</h1>
          <p className="text-sm text-slate-500">Track pending, confirmed, completed, and cancelled bookings by day or week.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" /> New Appointment
        </button>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
        {(['today', 'week', 'all'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setViewMode(mode)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
              viewMode === mode ? 'bg-white text-[#0b1c36] shadow-sm' : 'text-slate-600'
            }`}
          >
            {mode === 'week' ? 'Next 7 Days' : mode}
          </button>
        ))}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0b1c36]">Schedule Appointment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required list="customer-names" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <datalist id="customer-names">
              {customers.map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
            <input required value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="Service / Session" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Staff member (optional)" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input type="date" required value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <input type="time" required value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={5} max={720} value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} placeholder="Min" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
              <input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="INR" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            </div>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Booking notes" className="sm:col-span-2 lg:col-span-3 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={busy} className="px-5 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] disabled:opacity-60">
              Save Booking
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-200 text-slate-700 text-sm rounded-lg">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No appointments in this range.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Date & Time</th>
                <th className="py-3 px-4 font-semibold">Customer · Service</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((a) => {
                const locked = a.status === 'completed' || a.status === 'cancelled';
                return (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {a.scheduledDate} · {a.scheduledTime}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">
                        {a.customerName}
                        {a.isDemo && <span className="text-xs text-slate-400 font-normal ml-2">(Sample)</span>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {a.serviceName} · {a.durationMinutes}m{a.staffName ? ` · ${a.staffName}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatInr(a.amount)}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-medium capitalize ${
                          a.status === 'completed'
                            ? 'text-emerald-700'
                            : a.status === 'confirmed'
                            ? 'text-[#0891b2]'
                            : a.status === 'cancelled'
                            ? 'text-red-600'
                            : 'text-amber-700'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {!locked && a.status === 'pending' && (
                        <button type="button" onClick={() => handleStatus(a, 'confirmed')} className="text-xs font-medium text-[#0891b2] hover:underline mr-3">
                          Confirm
                        </button>
                      )}
                      {!locked && (
                        <>
                          <button type="button" onClick={() => handleStatus(a, 'completed')} className="text-xs font-medium text-emerald-700 hover:underline mr-3">
                            Complete
                          </button>
                          <button type="button" onClick={() => handleStatus(a, 'cancelled')} className="text-xs font-medium text-slate-500 hover:text-red-600 mr-2">
                            Cancel
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => setDeleteTarget(a)} aria-label="Delete appointment" className="p-1 text-slate-400 hover:text-red-600">
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete appointment?"
        description={`Remove ${deleteTarget?.customerName}'s booking on ${deleteTarget?.scheduledDate}?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
