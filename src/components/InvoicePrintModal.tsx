import React, { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import {
  INVOICE_STATUS_LABELS,
  Invoice,
  PAYMENT_METHOD_LABELS,
  UserProfile,
} from '../types';
import { formatCurrency, formatDisplayDate, formatNumber } from '../lib/utils';

interface InvoicePrintModalProps {
  invoice: Invoice | null;
  profile: UserProfile;
  onClose: () => void;
}

export function InvoicePrintModal({ invoice, profile, onClose }: InvoicePrintModalProps) {
  useEffect(() => {
    if (!invoice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const statusColor =
    invoice.status === 'paid'
      ? 'text-emerald-700'
      : invoice.status === 'partial'
        ? 'text-amber-700'
        : 'text-red-600';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px] overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden my-auto print-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50 border-b border-slate-200 no-print">
          <div className="text-sm font-medium text-slate-700">
            ইনভয়েস প্রিভিউ · <span className="font-mono">{invoice.invoiceNumber}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div className="p-8 md:p-10 bg-white text-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-slate-200">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {profile.shopName || 'আমার দোকান'}
              </h1>
              {profile.address ? (
                <p className="text-sm text-slate-600 mt-1">{profile.address}</p>
              ) : null}
              {profile.phone ? (
                <p className="text-sm text-slate-600 tabular-nums mt-0.5">
                  মোবাইল: {profile.phone}
                </p>
              ) : null}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium text-slate-500">ক্যাশ মেমো / ইনভয়েস</p>
              <p className="text-lg font-mono font-semibold text-slate-900 mt-0.5">
                {invoice.invoiceNumber}
              </p>
              <p className="text-sm text-slate-600 mt-1">
                তারিখ: {formatDisplayDate(invoice.date)}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 border-b border-slate-100 text-sm">
            <div>
              <p className="text-xs text-slate-500 mb-0.5">ক্রেতার নাম</p>
              <p className="font-semibold text-slate-900">{invoice.customerName}</p>
              {invoice.customerPhone ? (
                <p className="text-slate-600 tabular-nums">{invoice.customerPhone}</p>
              ) : null}
            </div>
            <div className="sm:text-right space-y-0.5">
              <p className="text-xs text-slate-500">পেমেন্ট তথ্য</p>
              <p className={`font-semibold ${statusColor}`}>
                {INVOICE_STATUS_LABELS[invoice.status]}
              </p>
              <p className="text-slate-600">
                মাধ্যম: {PAYMENT_METHOD_LABELS[invoice.paymentMethod]}
              </p>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-slate-600">
                  <th className="py-2.5 pr-3 text-left font-medium w-8">#</th>
                  <th className="py-2.5 px-2 text-left font-medium">পণ্যের বিবরণ</th>
                  <th className="py-2.5 px-2 text-right font-medium">পরিমাণ</th>
                  <th className="py-2.5 px-2 text-right font-medium">দর</th>
                  <th className="py-2.5 pl-2 text-right font-medium">মোট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item, idx) => (
                  <tr key={`${item.name}-${idx}`}>
                    <td className="py-3 pr-3 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-2 font-medium text-slate-900">{item.name}</td>
                    <td className="py-3 px-2 text-right text-slate-700 tabular-nums whitespace-nowrap">
                      {formatNumber(item.qty)} {item.unit}
                    </td>
                    <td className="py-3 px-2 text-right text-slate-700 font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(item.price)}
                    </td>
                    <td className="py-3 pl-2 text-right font-medium text-slate-900 font-mono tabular-nums whitespace-nowrap">
                      {formatCurrency(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-6">
            <div className="max-w-xs text-xs text-slate-500 space-y-1">
              {invoice.note ? (
                <p>
                  <span className="font-semibold text-slate-700">নোট:</span> {invoice.note}
                </p>
              ) : null}
              {profile.invoiceNote ? <p>{profile.invoiceNote}</p> : null}
            </div>
            <div className="w-full sm:w-64 space-y-2 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>মোট মূল্য</span>
                <span className="font-mono tabular-nums">{formatCurrency(invoice.subtotal)}</span>
              </div>
              {invoice.discount > 0 ? (
                <div className="flex justify-between text-slate-600">
                  <span>ছাড় (ডিসকাউন্ট)</span>
                  <span className="font-mono tabular-nums">-{formatCurrency(invoice.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between font-bold text-slate-900 text-base pt-2 border-t border-slate-200">
                <span>সর্বমোট বিল</span>
                <span className="font-mono tabular-nums">{formatCurrency(invoice.total)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>জমা</span>
                <span className="font-mono tabular-nums">{formatCurrency(invoice.paidAmount)}</span>
              </div>
              <div className="flex justify-between text-red-600 font-semibold">
                <span>বাকি</span>
                <span className="font-mono tabular-nums">{formatCurrency(invoice.dueAmount)}</span>
              </div>
            </div>
          </div>

          <div className="mt-14 pt-6 flex items-end justify-between text-xs text-slate-500">
            <div className="w-36 border-t border-slate-300 pt-1.5 text-center">ক্রেতার স্বাক্ষর</div>
            <div className="w-36 border-t border-slate-300 pt-1.5 text-center">বিক্রেতার স্বাক্ষর</div>
          </div>
        </div>
      </div>
    </div>
  );
}
