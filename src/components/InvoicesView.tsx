import React, { useMemo, useState } from 'react';
import { Banknote, Download, Plus, Printer, Search, Trash2 } from 'lucide-react';
import {
  FIELD_LIMITS,
  INVOICE_STATUS_LABELS,
  Invoice,
  InvoiceStatus,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
} from '../types';
import { collectInvoicePayment, removeInvoice } from '../lib/firestoreService';
import {
  downloadCsv,
  formatCurrency,
  formatDisplayDate,
  getReadableErrorMessage,
} from '../lib/utils';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';

interface InvoicesViewProps {
  uid: string;
  invoices: Invoice[];
  onNewInvoice: () => void;
  onViewInvoice: (invoice: Invoice) => void;
  onNotify: (msg: string) => void;
}

export function InvoicesView({
  uid,
  invoices,
  onNewInvoice,
  onViewInvoice,
  onNotify,
}: InvoicesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNote, setPayNote] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...invoices]
      .sort((a, b) => (b.date + b.invoiceNumber).localeCompare(a.date + a.invoiceNumber))
      .filter((inv) => {
        if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          inv.customerPhone.toLowerCase().includes(q)
        );
      });
  }, [invoices, search, statusFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, inv) => ({
        total: acc.total + inv.total,
        paid: acc.paid + inv.paidAmount,
        due: acc.due + inv.dueAmount,
      }),
      { total: 0, paid: 0, due: 0 }
    );
  }, [filtered]);

  const openPayModal = (inv: Invoice) => {
    setPayTarget(inv);
    setPayAmount(String(inv.dueAmount));
    setPayMethod('cash');
    setPayNote(inv.note || '');
    setPayError('');
  };

  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const val = Number(payAmount);
    if (!Number.isFinite(val) || val <= 0) {
      setPayError('সঠিক জমার পরিমাণ লিখুন।');
      return;
    }
    setPaying(true);
    setPayError('');
    try {
      await collectInvoicePayment(uid, payTarget, val, payMethod, payNote);
      setPayTarget(null);
      onNotify('বাকি টাকা সফলভাবে জমা হয়েছে।');
    } catch (err) {
      setPayError(getReadableErrorMessage(err));
    } finally {
      setPaying(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeInvoice(uid, deleteTarget.id);
      setDeleteTarget(null);
      onNotify('ইনভয়েসটি মুছে ফেলা হয়েছে।');
    } catch (err) {
      onNotify(getReadableErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'invoices-hisabkhata.csv',
      ['ইনভয়েস নং', 'তারিখ', 'ক্রেতা', 'মোবাইল', 'মোট বিল', 'জমা', 'বাকি', 'অবস্থা', 'মাধ্যম'],
      filtered.map((inv) => [
        inv.invoiceNumber,
        inv.date,
        inv.customerName,
        inv.customerPhone,
        inv.total,
        inv.paidAmount,
        inv.dueAmount,
        INVOICE_STATUS_LABELS[inv.status],
        PAYMENT_METHOD_LABELS[inv.paymentMethod],
      ])
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ইনভয়েস নং, নাম বা মোবাইল দিয়ে খুঁজুন"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            {(['all', 'paid', 'partial', 'unpaid'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'all' ? 'সব' : INVOICE_STATUS_LABELS[status]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {filtered.length > 0 ? (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              CSV ডাউনলোড
            </button>
          ) : null}
          <button
            type="button"
            onClick={onNewInvoice}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            নতুন ইনভয়েস
          </button>
        </div>
      </div>

      {/* Quick Inline Summary */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
        <span>
          মোট বিল: <strong className="font-mono text-slate-900 tabular-nums">{formatCurrency(totals.total)}</strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          মোট জমা: <strong className="font-mono text-emerald-700 tabular-nums">{formatCurrency(totals.paid)}</strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          মোট বাকি: <strong className="font-mono text-red-600 tabular-nums">{formatCurrency(totals.due)}</strong>
        </span>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-500 mb-3">কোনো ইনভয়েস পাওয়া যায়নি।</p>
            <button
              type="button"
              onClick={onNewInvoice}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              নতুন ইনভয়েস তৈরি করুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 text-left font-medium">ইনভয়েস নং</th>
                  <th className="py-3 px-4 text-left font-medium">ক্রেতা</th>
                  <th className="py-3 px-4 text-left font-medium">তারিখ</th>
                  <th className="py-3 px-4 text-right font-medium">মোট বিল</th>
                  <th className="py-3 px-4 text-right font-medium">জমা</th>
                  <th className="py-3 px-4 text-right font-medium">বাকি</th>
                  <th className="py-3 px-4 text-left font-medium">অবস্থা</th>
                  <th className="py-3 px-4 text-right font-medium">কাজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => {
                  const statusClass =
                    inv.status === 'paid'
                      ? 'text-emerald-700'
                      : inv.status === 'partial'
                        ? 'text-amber-700'
                        : 'text-red-600';
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewInvoice(inv)}
                          className="hover:text-teal-700 hover:underline"
                        >
                          {inv.invoiceNumber}
                        </button>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{inv.customerName}</div>
                        {inv.customerPhone ? (
                          <div className="text-xs text-slate-500 tabular-nums">{inv.customerPhone}</div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDisplayDate(inv.date)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(inv.total)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                        {formatCurrency(inv.paidAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-red-600 whitespace-nowrap">
                        {formatCurrency(inv.dueAmount)}
                      </td>
                      <td className={`py-3 px-4 font-medium whitespace-nowrap ${statusClass}`}>
                        {INVOICE_STATUS_LABELS[inv.status]}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {inv.status !== 'paid' ? (
                            <button
                              type="button"
                              onClick={() => openPayModal(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors"
                              title="বাকি টাকা জমা নিন"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              জমা
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => onViewInvoice(inv)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                            title="প্রিন্ট / দেখুন"
                            aria-label="ইনভয়েস দেখুন"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inv)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            title="মুছে ফেলুন"
                            aria-label="ইনভয়েস মুছে ফেলুন"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title="বাকি টাকা জমা নিন"
        subtitle={
          payTarget
            ? `${payTarget.invoiceNumber} · ${payTarget.customerName}`
            : undefined
        }
        maxWidth="max-w-md"
      >
        {payTarget ? (
          <form onSubmit={handleCollectPayment} className="space-y-4">
            {payError ? (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {payError}
              </div>
            ) : null}
            <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-50 text-sm">
              <span className="text-slate-600">বর্তমান বাকি</span>
              <span className="font-mono font-bold text-red-600 tabular-nums">
                {formatCurrency(payTarget.dueAmount)}
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                আজকের জমা (৳) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                max={payTarget.dueAmount}
                step="any"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">মাধ্যম</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="cash">নগদ</option>
                <option value="bkash">বিকাশ</option>
                <option value="nagad">নগদ ওয়ালেট</option>
                <option value="bank">ব্যাংক</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">নোট (ঐচ্ছিক)</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.note}
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={paying}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60"
              >
                {paying ? 'সেভ হচ্ছে...' : 'জমা নিশ্চিত করুন'}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="ইনভয়েস মুছবেন?"
        description={
          deleteTarget
            ? `${deleteTarget.invoiceNumber} (${deleteTarget.customerName}) স্থায়ীভাবে মুছে যাবে।`
            : ''
        }
        loading={deleting}
      />
    </div>
  );
}
