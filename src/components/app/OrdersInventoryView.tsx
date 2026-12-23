import React, { useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import type { Customer, InventoryItem, OrderRecord, OrderStatus, PaymentMethod } from '../../types/domain.ts';
import {
  createInventoryItem,
  createOrder,
  deleteInventoryItem,
  deleteOrder,
  updateInventoryItem,
  updateOrderStatus,
} from '../../services/firestoreService.ts';
import { ConfirmDialog, formatInr, StatusNotice } from '../common/UiPrimitives.tsx';

export function OrdersView({
  businessId,
  uid,
  orders,
  customers,
  onRefresh,
}: {
  businessId: string;
  uid: string;
  orders: OrderRecord[];
  customers: Customer[];
  onRefresh: () => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OrderRecord | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [itemsSummary, setItemsSummary] = useState('');
  const [itemCount, setItemCount] = useState('1');
  const [totalAmount, setTotalAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !itemsSummary.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const matched = customers.find((c) => c.name.toLowerCase() === customerName.trim().toLowerCase());
      await createOrder(businessId, uid, {
        customerId: matched?.id,
        customerName: customerName.trim(),
        itemsSummary: itemsSummary.trim(),
        itemCount: Math.max(1, Number(itemCount) || 1),
        totalAmount: Math.max(0, Number(totalAmount) || 0),
        paymentMethod,
        status: 'pending',
        isDemo: false,
      });
      setShowForm(false);
      setCustomerName('');
      setItemsSummary('');
      setTotalAmount('');
      setNotice({ type: 'success', message: 'Order logged.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Unable to save order.' });
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (id: string, status: OrderStatus) => {
    setBusy(true);
    try {
      await updateOrderStatus(businessId, id, status);
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Orders</h1>
          <p className="text-sm text-slate-500">Log customer orders, payment methods, and fulfillment status in INR.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" /> New Order
        </button>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input required list="ord-customers" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <datalist id="ord-customers">{customers.map((c) => <option key={c.id} value={c.name} />)}</datalist>
            <input required value={itemsSummary} onChange={(e) => setItemsSummary(e.target.value)} placeholder="Items summary" className="sm:col-span-2 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input type="number" min={1} value={itemCount} onChange={(e) => setItemCount(e.target.value)} placeholder="Item qty" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <input type="number" min={0} required value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} placeholder="Total INR" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className="border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white">
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="razorpay_test">Razorpay Test</option>
            </select>
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className="px-5 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg">Save Order</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-200 text-slate-700 text-sm rounded-lg">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No orders recorded yet.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Customer · Items</th>
                <th className="py-3 px-4 font-semibold">Method</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => {
                const locked = o.status === 'fulfilled' || o.status === 'cancelled';
                return (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">
                        {o.customerName}
                        {o.isDemo && <span className="text-xs text-slate-400 font-normal ml-2">(Sample)</span>}
                      </p>
                      <p className="text-xs text-slate-500">{o.itemsSummary} · {o.itemCount} items</p>
                    </td>
                    <td className="py-3 px-4 uppercase font-mono text-xs text-slate-600">{o.paymentMethod.replace('_', ' ')}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{formatInr(o.totalAmount)}</td>
                    <td className="py-3 px-4 capitalize text-xs font-medium text-slate-700">{o.status}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {!locked && o.status === 'pending' && (
                        <button type="button" onClick={() => handleStatus(o.id, 'paid')} className="text-xs font-medium text-[#0891b2] hover:underline mr-3">Mark Paid</button>
                      )}
                      {!locked && (
                        <button type="button" onClick={() => handleStatus(o.id, 'fulfilled')} className="text-xs font-medium text-emerald-700 hover:underline mr-3">Fulfill</button>
                      )}
                      <button type="button" onClick={() => setDeleteTarget(o)} aria-label="Delete order" className="p-1 text-slate-400 hover:text-red-600">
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
        title="Delete order?"
        description={`Delete order for ${deleteTarget?.customerName} (${formatInr(deleteTarget?.totalAmount || 0)})?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await deleteOrder(businessId, deleteTarget.id);
            setDeleteTarget(null);
            await onRefresh();
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function InventoryView({
  businessId,
  uid,
  inventory,
  onRefresh,
}: {
  businessId: string;
  uid: string;
  inventory: InventoryItem[];
  onRefresh: () => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [quantity, setQuantity] = useState('10');
  const [reorderLevel, setReorderLevel] = useState('3');
  const [unitPrice, setUnitPrice] = useState('500');
  const [unit, setUnit] = useState('pcs');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      await createInventoryItem(businessId, uid, {
        sku: sku.trim(),
        name: name.trim(),
        category: category.trim() || 'General',
        quantity: Math.max(0, Number(quantity) || 0),
        reorderLevel: Math.max(0, Number(reorderLevel) || 0),
        unitPrice: Math.max(0, Number(unitPrice) || 0),
        unit: unit.trim() || 'pcs',
        isDemo: false,
      });
      setShowForm(false);
      setSku('');
      setName('');
      setNotice({ type: 'success', message: 'Inventory item added.' });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Unable to save item.' });
    } finally {
      setBusy(false);
    }
  };

  const adjustQty = async (item: InventoryItem, delta: number) => {
    const next = Math.max(0, item.quantity + delta);
    try {
      await updateInventoryItem(businessId, item.id, { quantity: next });
      await onRefresh();
    } catch (err) {
      setNotice({ type: 'error', message: err instanceof Error ? err.message : 'Stock update failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0b1c36] tracking-tight">Inventory</h1>
          <p className="text-sm text-slate-500">Track SKU quantities, INR unit prices, and reorder alerts.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg hover:bg-[#13294b] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" /> Add Item
        </button>
      </div>

      {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU code" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Product name" className="sm:col-span-2 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            <input type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Quantity" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <input type="number" min={0} value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} placeholder="Reorder level" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <input type="number" min={0} value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder="Unit price INR" className="border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono" />
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit (pcs/bottle)" className="border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className="px-5 py-2 bg-[#0b1c36] text-white text-sm font-medium rounded-lg">Save Item</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-slate-200 text-slate-700 text-sm rounded-lg">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {inventory.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No inventory items yet.</div>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">SKU · Product</th>
                <th className="py-3 px-4 font-semibold text-right">Unit Price</th>
                <th className="py-3 px-4 font-semibold text-right">Stock Level</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.map((item) => {
                const low = item.quantity <= item.reorderLevel;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">
                        {item.name}
                        {item.isDemo && <span className="text-xs text-slate-400 font-normal ml-2">(Sample)</span>}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">{item.sku} · {item.category}</p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatInr(item.unitPrice)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {item.quantity} {item.unit} <span className="text-slate-400 text-xs">(min {item.reorderLevel})</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span className={low ? 'text-amber-700' : 'text-emerald-700'}>
                        {low ? 'Low Stock' : 'In Stock'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button type="button" onClick={() => adjustQty(item, -1)} aria-label="Decrease stock" className="p-1.5 border border-slate-200 rounded hover:bg-slate-100 mr-1">
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => adjustQty(item, 1)} aria-label="Increase stock" className="p-1.5 border border-slate-200 rounded hover:bg-slate-100 mr-2">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(item)} aria-label="Delete item" className="p-1 text-slate-400 hover:text-red-600">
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
        title="Delete inventory item?"
        description={`Remove ${deleteTarget?.name} (${deleteTarget?.sku}) from inventory?`}
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await deleteInventoryItem(businessId, deleteTarget.id);
            setDeleteTarget(null);
            await onRefresh();
          } finally {
            setBusy(false);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
