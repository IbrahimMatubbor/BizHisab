import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Customer,
  FIELD_LIMITS,
  Invoice,
  InvoiceItem,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Product,
  UserProfile,
} from '../types';
import { createInvoiceBatch } from '../lib/firestoreService';
import {
  buildInvoiceNumber,
  formatCurrency,
  getReadableErrorMessage,
  getTodayISO,
} from '../lib/utils';
import { Modal } from './Modal';

interface InvoiceFormModalProps {
  open: boolean;
  onClose: () => void;
  uid: string;
  profile: UserProfile;
  products: Product[];
  customers: Customer[];
  onCreated: (invoice: Invoice) => void;
}

interface DraftRow {
  productId: string;
  name: string;
  unit: string;
  qty: string;
  price: string;
}

export function InvoiceFormModal({
  open,
  onClose,
  uid,
  profile,
  products,
  customers,
  onCreated,
}: InvoiceFormModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('নগদ কাস্টমার');
  const [customerPhone, setCustomerPhone] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [rows, setRows] = useState<DraftRow[]>([
    { productId: '', name: '', unit: 'পিস', qty: '1', price: '' },
  ]);
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const subtotal = useMemo(() => {
    return rows.reduce((sum, r) => {
      const q = Number(r.qty) || 0;
      const p = Number(r.price) || 0;
      return sum + q * p;
    }, 0);
  }, [rows]);

  const discountVal = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const total = Math.max(0, subtotal - discountVal);
  const effectivePaid =
    paidAmount === '' ? total : Math.min(total, Math.max(0, Number(paidAmount) || 0));
  const due = Math.max(0, total - effectivePaid);

  const nextNumber = buildInvoiceNumber(profile.invoicePrefix, profile.nextInvoiceSeq);

  const handleSelectCustomer = (id: string) => {
    setCustomerId(id);
    if (!id) {
      setCustomerName('নগদ কাস্টমার');
      setCustomerPhone('');
      return;
    }
    const found = customers.find((c) => c.id === id);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
    }
  };

  const handleSelectProduct = (idx: number, prodId: string) => {
    const found = products.find((p) => p.id === prodId);
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (!found) return { ...row, productId: '' };
        return {
          ...row,
          productId: found.id,
          name: found.name,
          unit: found.unit,
          price: String(found.sellPrice),
        };
      })
    );
  };

  const updateRow = (idx: number, field: keyof DraftRow, value: string) => {
    setRows((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addRow = () => {
    if (rows.length >= FIELD_LIMITS.invoiceItemsMax) return;
    setRows((prev) => [...prev, { productId: '', name: '', unit: 'পিস', qty: '1', price: '' }]);
  };

  const removeRow = (idx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetForm = () => {
    setCustomerId('');
    setCustomerName('নগদ কাস্টমার');
    setCustomerPhone('');
    setDate(getTodayISO());
    setRows([{ productId: '', name: '', unit: 'পিস', qty: '1', price: '' }]);
    setDiscount('0');
    setPaidAmount('');
    setPaymentMethod('cash');
    setNote('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validItems: InvoiceItem[] = [];
    for (const r of rows) {
      const name = r.name.trim();
      const qty = Number(r.qty);
      const price = Number(r.price);
      if (!name || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
        continue;
      }
      validItems.push({
        productId: r.productId,
        name,
        unit: r.unit.trim() || 'পিস',
        qty,
        price,
        total: qty * price,
      });
    }

    if (validItems.length === 0) {
      setError('কমপক্ষে একটি সঠিক পণ্য ও দাম লিখুন।');
      return;
    }

    if (!customerName.trim()) {
      setError('ক্রেতার নাম লিখুন।');
      return;
    }

    setSaving(true);
    try {
      const created = await createInvoiceBatch(uid, profile, products, {
        customerId,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        date,
        discount: discountVal,
        paidAmount: effectivePaid,
        paymentMethod,
        note: note.trim(),
        items: validItems,
      });
      resetForm();
      onCreated(created);
      onClose();
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="নতুন ইনভয়েস তৈরি করুন"
      subtitle={`ইনভয়েস নম্বর: ${nextNumber}`}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error ? (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {/* Customer & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              তালিকা থেকে কাস্টমার
            </label>
            <select
              value={customerId}
              onChange={(e) => handleSelectCustomer(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="">নগদ / নতুন কাস্টমার</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.phone ? `(${c.phone})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">ক্রেতার নাম *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.customerName}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="যেমন: করিম মিয়া"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">তারিখ *</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              মোবাইল নম্বর (ঐচ্ছিক)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.phone}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">পেমেন্ট মাধ্যম</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Items List */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-slate-800">পণ্যের তালিকা</h3>
            <button
              type="button"
              onClick={addRow}
              disabled={rows.length >= FIELD_LIMITS.invoiceItemsMax}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              আরও পণ্য যোগ করুন
            </button>
          </div>
          <div className="space-y-2.5">
            {rows.map((row, idx) => {
              const lineTotal = (Number(row.qty) || 0) * (Number(row.price) || 0);
              return (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <div className="col-span-12 sm:col-span-4 space-y-1.5">
                    {products.length > 0 ? (
                      <select
                        value={row.productId}
                        onChange={(e) => handleSelectProduct(idx, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="">স্টক থেকে বাছুন (ঐচ্ছিক)</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {formatCurrency(p.sellPrice)} (স্টক: {p.stock})
                          </option>
                        ))}
                      </select>
                    ) : null}
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.productName}
                      value={row.name}
                      onChange={(e) => updateRow(idx, 'name', e.target.value)}
                      placeholder="পণ্যের নাম লিখুন"
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={row.qty}
                      onChange={(e) => updateRow(idx, 'qty', e.target.value)}
                      placeholder="পরিমাণ"
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={row.price}
                      onChange={(e) => updateRow(idx, 'price', e.target.value)}
                      placeholder="দর (৳)"
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-md bg-white text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-3 text-right font-mono text-sm font-medium text-slate-900 tabular-nums pr-1">
                    {formatCurrency(lineTotal)}
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      disabled={rows.length <= 1}
                      className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 transition-colors"
                      aria-label="সারি বাদ দিন"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Summary & Note */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-3 border-t border-slate-200">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              মন্তব্য / নোট (ঐচ্ছিক)
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.note}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: বাকি টাকা আগামী সপ্তাহে পরিশোধ করবেন"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>মোট মূল্য</span>
              <span className="font-mono tabular-nums font-medium">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label className="text-slate-600">ছাড় (৳)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-32 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg text-right font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="flex items-center justify-between font-bold text-slate-900 text-base pt-2 border-t border-slate-200">
              <span>সর্বমোট বিল</span>
              <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label className="text-emerald-700 font-medium">জমা টাকা (৳)</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPaidAmount('0')}
                  className="text-xs text-slate-500 hover:text-slate-800 underline whitespace-nowrap"
                >
                  বাকি
                </button>
                <button
                  type="button"
                  onClick={() => setPaidAmount(String(total))}
                  className="text-xs text-teal-700 hover:text-teal-900 underline whitespace-nowrap"
                >
                  পুরো
                </button>
                <input
                  type="number"
                  min="0"
                  max={total}
                  step="any"
                  value={paidAmount === '' ? total : paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-28 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg text-right font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-red-600 font-semibold">
              <span>বাকি থাকবে</span>
              <span className="font-mono tabular-nums">{formatCurrency(due)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {saving ? 'সেভ হচ্ছে...' : 'ইনভয়েস সেভ ও প্রিন্ট'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
