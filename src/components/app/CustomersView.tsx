import React, { useState } from 'react';
import { Plus, Search, Trash2, Edit2 } from 'lucide-react';
import type { AppLanguage, Customer, CustomerSegment } from '../../types/domain.ts';
import { LANGUAGE_LABELS } from '../../types/domain.ts';
import { createCustomer, deleteCustomer, updateCustomer } from '../../services/firestoreService.ts';
import { ConfirmDialog, formatInr, StatusNotice } from '../common/UiPrimitives.tsx';

export function CustomersView({
  businessId,
  uid,
  customers,
  onRefresh,
  defaultLanguage,
}: {
  businessId: string;
  uid: string;
  customers: Customer[];
  onRefresh: () => Promise<void>;
  defaultLanguage: AppLanguage;
}) {
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'all' | CustomerSegment>('all');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [segment, setSegment] = useState<CustomerSegment>('new');
  const [preferredLanguage, setPreferredLanguage] = useState<AppLanguage>(defaultLanguage);
  const [consentWhatsapp, setConsentWhatsapp] = useState(true);
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [lastInteraction, setLastInteraction] = useState('');
  const [notes, setNotes] = useState('');
  const [totalVisits, setTotalVisits] = useState('1');
  const [totalSpent, setTotalSpent] = useState('0');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setEmail('');
    setSegment('new');
    setPreferredLanguage(defaultLanguage);
    setConsentWhatsapp(true);
    setConsentMarketing(false);
    setLastInteraction('');
    setNotes('');
    setTotalVisits('1');
    setTotalSpent('0');
    setShowForm(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email || '');
    setSegment(c.segment);
    setPreferredLanguage(c.preferredLanguage);
    setConsentWhatsapp(c.consentWhatsapp);
    setConsentMarketing(c.consentMarketing);
    setLastInteraction(c.lastInteraction || '');
    setNotes(c.notes || '');
    setTotalVisits(String(c.totalVisits ?? 0));
    setTotalSpent(String(c.totalSpent ?? 0));
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.trim().length < 5) {
      setNotice({ type: 'error', message: 'Customer name and valid phone number are required.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      if (editing) {
        await updateCustomer(businessId, editing.id, {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          segment,
          preferredLanguage,
          consentWhatsapp,
          consentMarketing,
          lastInteraction: lastInteraction.trim(),
          notes: notes.trim(),
          totalVisits: Number(totalVisits) || 0,
          totalSpent: Number(totalSpent) || 0,
        });
        setNotice({ type: 'success', message: 'Customer record updated.' });
      } else {
        await createCustomer(businessId, uid, {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          segment,
          preferredLanguage,
          consentWhatsapp,
          consentMarketing,
          lastInteraction: lastInteraction.trim() || undefined,
          notes: notes.trim() || undefined,
          totalVisits: Number(totalVisits) || 0,
          totalSpent: Number(totalSpent) || 0,
          isDemo: false,
        });
        setNotice({ type: 'success', message: 'Customer added to workspace.' });
      }
      setShowForm(false);
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteCustomer(businessId, deleteTarget.id);
      setDeleteTarget(null);
      setNotice({ type: 'success', message: 'Customer record permanently deleted.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Delete failed.' });
    } finally {
      setBusy(false);
    }
  };

  const filtered = customers.filter((c) => {
    const matchesSegment = segmentFilter === 'all' || c.segment === segmentFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q);
    return matchesSegment && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Customer CRM</h1>
          <p className="text-sm text-slate-500">Manage customer records, segments, interaction history, and DPDP consent preferences.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" /> Add Customer
        </button>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, or email..."
            className="w-full border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#0891b2]"
          />
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['all', 'new', 'regular', 'inactive', 'enquiry'] as const).map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => setSegmentFilter(seg)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                segmentFilter === seg ? 'bg-white text-[#0b1c36] shadow-sm' : 'text-slate-600 hover:text-[#0b1c36]'
              }`}
            >
              {seg}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0b1c36]">{editing ? 'Edit Customer' : 'New Customer'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name" maxLength={120} className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+91 ...)" maxLength={24} className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" maxLength={200} className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <select value={segment} onChange={(e) => setSegment(e.target.value as CustomerSegment)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              <option value="new">New</option>
              <option value="regular">Regular</option>
              <option value="inactive">Inactive</option>
              <option value="enquiry">Enquiry</option>
            </select>
            <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as AppLanguage)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              {(Object.keys(LANGUAGE_LABELS) as AppLanguage[]).map((l) => (
                <option key={l} value={l}>{LANGUAGE_LABELS[l]}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={0} value={totalVisits} onChange={(e) => setTotalVisits(e.target.value)} placeholder="Visits" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
              <input type="number" min={0} value={totalSpent} onChange={(e) => setTotalSpent(e.target.value)} placeholder="INR Spent" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            </div>
            <input value={lastInteraction} onChange={(e) => setLastInteraction(e.target.value)} placeholder="Last interaction summary" maxLength={500} className="sm:col-span-2 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Private notes" maxLength={1000} className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-slate-700 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={consentWhatsapp} onChange={(e) => setConsentWhatsapp(e.target.checked)} className="accent-[#0891b2]" />
              WhatsApp follow-up consent
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={consentMarketing} onChange={(e) => setConsentMarketing(e.target.checked)} className="accent-[#0891b2]" />
              Marketing offers consent
            </label>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={busy} className="px-5 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] disabled:opacity-60">
              {busy ? 'Saving...' : 'Save Customer'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-200 text-slate-700 text-sm rounded-lg hover:bg-slate-50">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-500 mb-3">No customer records match your view.</p>
            <button type="button" onClick={openCreate} className="text-sm font-medium text-[#0891b2] hover:underline">
              Add your first customer
            </button>
          </div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold">Segment · Language</th>
                <th className="py-3 px-4 font-semibold">Consent</th>
                <th className="py-3 px-4 font-semibold text-right">Visits</th>
                <th className="py-3 px-4 font-semibold text-right">Total Spend</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">
                      {c.name}
                      {c.isDemo && <span className="text-xs text-slate-400 font-normal ml-2">(Sample)</span>}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">{c.phone}</p>
                    {c.lastInteraction && <p className="text-xs text-slate-500 truncate max-w-xs">{c.lastInteraction}</p>}
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    <span className="capitalize">{c.segment}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="uppercase text-xs font-mono">{c.preferredLanguage}</span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {c.consentWhatsapp ? 'WhatsApp Yes' : 'WhatsApp No'} · {c.consentMarketing ? 'Offers Yes' : 'Offers No'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{c.totalVisits}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#0b1c36]">
                    {formatInr(c.totalSpent)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button type="button" onClick={() => openEdit(c)} aria-label="Edit customer" className="p-1.5 text-slate-500 hover:text-[#0b1c36] mr-1">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(c)} aria-label="Delete customer" className="p-1.5 text-slate-500 hover:text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete customer record?"
        description={`This permanently removes ${deleteTarget?.name || 'this customer'} from your workspace in line with customer deletion requests. This cannot be undone.`}
        confirmLabel="Delete permanently"
        destructive
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
