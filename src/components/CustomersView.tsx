import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { Customer, FIELD_LIMITS, INVOICE_STATUS_LABELS, Invoice } from '../types';
import {
  CustomerWithStats,
  createCustomer,
  removeCustomer,
  updateCustomer,
} from '../lib/firestoreService';
import { formatCurrency, formatDisplayDate, getReadableErrorMessage } from '../lib/utils';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';

interface CustomersViewProps {
  uid: string;
  customers: Customer[];
  invoices: Invoice[];
  onViewInvoice: (inv: Invoice) => void;
  onNotify: (msg: string) => void;
}

export function CustomersView({
  uid,
  customers,
  invoices,
  onViewInvoice,
  onNotify,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [dueOnly, setDueOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [selectedCustomer, setSelectedCustomer] = useState<CustomerWithStats | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);

  const enrichedCustomers: CustomerWithStats[] = useMemo(() => {
    const stats = new Map<
      string,
      { totalPurchased: number; totalPaid: number; totalDue: number; invoiceCount: number }
    >();
    for (const inv of invoices) {
      if (!inv.customerId) continue;
      const prev = stats.get(inv.customerId) || {
        totalPurchased: 0,
        totalPaid: 0,
        totalDue: 0,
        invoiceCount: 0,
      };
      stats.set(inv.customerId, {
        totalPurchased: prev.totalPurchased + inv.total,
        totalPaid: prev.totalPaid + inv.paidAmount,
        totalDue: prev.totalDue + inv.dueAmount,
        invoiceCount: prev.invoiceCount + 1,
      });
    }

    return customers
      .map((c) => {
        const s = stats.get(c.id) || {
          totalPurchased: 0,
          totalPaid: 0,
          totalDue: 0,
          invoiceCount: 0,
        };
        return { ...c, ...s };
      })
      .sort((a, b) => b.totalDue - a.totalDue || a.name.localeCompare(b.name));
  }, [customers, invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCustomers.filter((c) => {
      if (dueOnly && c.totalDue <= 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    });
  }, [enrichedCustomers, search, dueOnly]);

  const totalDueAll = useMemo(
    () => enrichedCustomers.reduce((sum, c) => sum + c.totalDue, 0),
    [enrichedCustomers]
  );

  const selectedInvoices = useMemo(() => {
    if (!selectedCustomer) return [];
    return invoices
      .filter((inv) => inv.customerId === selectedCustomer.id)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [invoices, selectedCustomer]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setAddress('');
    setNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setNote(c.note);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('কাস্টমারের নাম লিখুন।');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      note: note.trim(),
    };
    try {
      if (editing) {
        await updateCustomer(uid, editing.id, payload);
        onNotify('কাস্টমারের তথ্য আপডেট হয়েছে।');
      } else {
        await createCustomer(uid, payload);
        onNotify('নতুন কাস্টমার যোগ হয়েছে।');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeCustomer(uid, deleteTarget.id);
      setDeleteTarget(null);
      if (selectedCustomer?.id === deleteTarget.id) setSelectedCustomer(null);
      onNotify('কাস্টমারটি মুছে ফেলা হয়েছে।');
    } catch (err) {
      onNotify(getReadableErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম বা মোবাইল নম্বর খুঁজুন"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <button
            type="button"
            onClick={() => setDueOnly((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              dueOnly
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            শুধু বাকি আছে
          </button>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          নতুন কাস্টমার
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-slate-600">
        <span>
          মোট কাস্টমার:{' '}
          <strong className="font-mono text-slate-900 tabular-nums">{customers.length}</strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          কাস্টমারের কাছে মোট পাওনা:{' '}
          <strong className="font-mono text-red-600 tabular-nums">
            {formatCurrency(totalDueAll)}
          </strong>
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-500 mb-3">কোনো কাস্টমার পাওয়া যায়নি।</p>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              প্রথম কাস্টমার যোগ করুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 text-left font-medium">কাস্টমারের নাম</th>
                  <th className="py-3 px-4 text-left font-medium">মোবাইল</th>
                  <th className="py-3 px-4 text-right font-medium">মোট কেনাকাটা</th>
                  <th className="py-3 px-4 text-right font-medium">জমা</th>
                  <th className="py-3 px-4 text-right font-medium">বাকি</th>
                  <th className="py-3 px-4 text-right font-medium">কাজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="font-medium text-slate-900 hover:text-teal-700 hover:underline text-left"
                      >
                        {c.name}
                      </button>
                      {c.address ? (
                        <div className="text-xs text-slate-500 truncate max-w-[200px]">
                          {c.address}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {c.phone || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {formatCurrency(c.totalPurchased)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                      {formatCurrency(c.totalPaid)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        c.totalDue > 0 ? 'text-red-600' : 'text-slate-500'
                      }`}
                    >
                      {formatCurrency(c.totalDue)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(c)}
                          className="px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                        >
                          হিসাব
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          aria-label="সম্পাদনা করুন"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          aria-label="মুছে ফেলুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Customer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'কাস্টমারের তথ্য পরিবর্তন' : 'নতুন কাস্টমার যোগ করুন'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {formError}
            </div>
          ) : null}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">নাম *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.customerName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="যেমন: রহিম স্টোর"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">মোবাইল নম্বর</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">ঠিকানা</label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.address}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="যেমন: মিরপুর ১০, ঢাকা"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">নোট (ঐচ্ছিক)</label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.note}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer History Modal */}
      <Modal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.name || ''}
        subtitle={
          selectedCustomer
            ? `${selectedCustomer.phone || 'মোবাইল নেই'}${selectedCustomer.address ? ` · ${selectedCustomer.address}` : ''}`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {selectedCustomer ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 bg-slate-50 border border-slate-200 rounded-lg divide-x divide-slate-200 text-center">
              <div className="p-3">
                <p className="text-xs text-slate-500">মোট কেনাকাটা</p>
                <p className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                  {formatCurrency(selectedCustomer.totalPurchased)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-xs text-slate-500">জমা</p>
                <p className="font-mono font-bold text-emerald-700 tabular-nums mt-0.5">
                  {formatCurrency(selectedCustomer.totalPaid)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-xs text-slate-500">বাকি</p>
                <p className="font-mono font-bold text-red-600 tabular-nums mt-0.5">
                  {formatCurrency(selectedCustomer.totalDue)}
                </p>
              </div>
            </div>

            {selectedCustomer.note ? (
              <p className="text-sm text-slate-600">নোট: {selectedCustomer.note}</p>
            ) : null}

            <h3 className="text-sm font-semibold text-slate-900 pt-2">ইনভয়েস ইতিহাস</h3>
            {selectedInvoices.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                এই কাস্টমারের নামে কোনো ইনভয়েস নেই।
              </p>
            ) : (
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-3 text-left font-medium">ইনভয়েস</th>
                      <th className="py-2 px-3 text-left font-medium">তারিখ</th>
                      <th className="py-2 px-3 text-right font-medium">বিল</th>
                      <th className="py-2 px-3 text-right font-medium">বাকি</th>
                      <th className="py-2 px-3 text-left font-medium">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoices.map((inv) => (
                      <tr
                        key={inv.id}
                        onClick={() => {
                          setSelectedCustomer(null);
                          onViewInvoice(inv);
                        }}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-2.5 px-3 font-mono text-slate-900">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {formatDisplayDate(inv.date)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(inv.total)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-600">
                          {formatCurrency(inv.dueAmount)}
                        </td>
                        <td className="py-2.5 px-3">{INVOICE_STATUS_LABELS[inv.status]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="কাস্টমার মুছবেন?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}"-কে তালিকা থেকে মুছে ফেলা হবে। পুরোনো ইনভয়েসগুলো থেকে যাবে।`
            : ''
        }
        loading={deleting}
      />
    </div>
  );
}
