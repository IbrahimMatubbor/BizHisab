import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABELS,
  Expense,
  ExpenseCategory,
  FIELD_LIMITS,
  INVOICE_STATUS_LABELS,
  Invoice,
  UserProfile,
} from '../types';
import { saveShopSettings } from '../lib/firestoreService';
import {
  downloadCsv,
  formatCurrency,
  formatNumber,
  getMonthPrefix,
  getReadableErrorMessage,
  sanitizePrefix,
} from '../lib/utils';

interface ReportsViewProps {
  invoices: Invoice[];
  expenses: Expense[];
}

export function ReportsView({ invoices, expenses }: ReportsViewProps) {
  const [range, setRange] = useState<'month' | 'all'>('month');
  const thisMonth = getMonthPrefix();

  const scopedInvoices = useMemo(
    () => (range === 'month' ? invoices.filter((i) => i.date.startsWith(thisMonth)) : invoices),
    [invoices, range, thisMonth]
  );

  const scopedExpenses = useMemo(
    () => (range === 'month' ? expenses.filter((e) => e.date.startsWith(thisMonth)) : expenses),
    [expenses, range, thisMonth]
  );

  const summary = useMemo(() => {
    const totalSales = scopedInvoices.reduce((s, i) => s + i.total, 0);
    const totalCollected = scopedInvoices.reduce((s, i) => s + i.paidAmount, 0);
    const totalDue = scopedInvoices.reduce((s, i) => s + i.dueAmount, 0);
    const totalExpense = scopedExpenses.reduce((s, e) => s + e.amount, 0);
    return {
      totalSales,
      totalCollected,
      totalDue,
      totalExpense,
      netProfit: totalSales - totalExpense,
    };
  }, [scopedInvoices, scopedExpenses]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const exp of scopedExpenses) {
      map.set(exp.category, (map.get(exp.category) || 0) + exp.amount);
    }
    return Array.from(map.entries())
      .map(([cat, amount]) => ({
        name: EXPENSE_CATEGORY_LABELS[cat],
        amount,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [scopedExpenses]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number; unit: string }>();
    for (const inv of scopedInvoices) {
      for (const item of inv.items) {
        const key = item.name.toLowerCase();
        const prev = map.get(key) || { name: item.name, qty: 0, revenue: 0, unit: item.unit };
        map.set(key, {
          ...prev,
          qty: prev.qty + item.qty,
          revenue: prev.revenue + item.total,
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  }, [scopedInvoices]);

  const handleExportAll = () => {
    downloadCsv(
      `report-invoices-${range}.csv`,
      ['ইনভয়েস', 'তারিখ', 'ক্রেতা', 'মোট', 'জমা', 'বাকি', 'অবস্থা'],
      scopedInvoices.map((i) => [
        i.invoiceNumber,
        i.date,
        i.customerName,
        i.total,
        i.paidAmount,
        i.dueAmount,
        INVOICE_STATUS_LABELS[i.status],
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setRange('month')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              range === 'month' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            চলতি মাস
          </button>
          <button
            type="button"
            onClick={() => setRange('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              range === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            সর্বমোট
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportAll}
          disabled={scopedInvoices.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          রিপোর্ট ডাউনলোড (CSV)
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">মোট বিক্রি</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatCurrency(summary.totalSales)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">নগদ আদায়</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
            {formatCurrency(summary.totalCollected)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">মোট খরচ</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatCurrency(summary.totalExpense)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">নিট লাভ / ক্ষতি</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${
              summary.netProfit >= 0 ? 'text-teal-700' : 'text-red-600'
            }`}
          >
            {formatCurrency(summary.netProfit)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-4">খাত অনুযায়ী খরচ</h2>
          {expenseByCategory.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">এই সময়ে কোনো খরচ নেই।</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseByCategory} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={(v) => `৳${v}`} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={90}
                    tick={{ fill: '#334155', fontSize: 12 }}
                  />
                  <Tooltip formatter={(value: unknown) => [formatCurrency(Number(value) || 0), 'খরচ']} />
                  <Bar dataKey="amount" fill="#0f766e" radius={[0, 4, 4, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">সর্বাধিক বিক্রিত পণ্য</h2>
          </div>
          {topProducts.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">এই সময়ে কোনো বিক্রি নেই।</p>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-5 text-left font-medium">পণ্য</th>
                  <th className="py-2.5 px-4 text-right font-medium">পরিমাণ</th>
                  <th className="py-2.5 px-5 text-right font-medium">মোট বিক্রি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topProducts.map((p) => (
                  <tr key={p.name}>
                    <td className="py-2.5 px-5 font-medium text-slate-900">{p.name}</td>
                    <td className="py-2.5 px-4 text-right text-slate-600 tabular-nums whitespace-nowrap">
                      {formatNumber(p.qty)} {p.unit}
                    </td>
                    <td className="py-2.5 px-5 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatCurrency(p.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

interface SettingsViewProps {
  uid: string;
  profile: UserProfile;
  onUpdated: (next: Partial<UserProfile>) => void;
  onNotify: (msg: string) => void;
}

export function SettingsView({ uid, profile, onUpdated, onNotify }: SettingsViewProps) {
  const [shopName, setShopName] = useState(profile.shopName);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(profile.address);
  const [invoicePrefix, setInvoicePrefix] = useState(profile.invoicePrefix);
  const [invoiceNote, setInvoiceNote] = useState(profile.invoiceNote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      setError('দোকানের নাম লিখুন।');
      return;
    }
    setSaving(true);
    setError('');
    const next = {
      shopName: shopName.trim(),
      ownerName: ownerName.trim() || 'মালিক',
      phone: phone.trim(),
      address: address.trim(),
      invoicePrefix: sanitizePrefix(invoicePrefix),
      invoiceNote: invoiceNote.trim(),
    };
    try {
      await saveShopSettings(uid, next);
      onUpdated(next);
      onNotify('দোকানের তথ্য সফলভাবে সেভ হয়েছে।');
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-slate-900">দোকানের তথ্য ও ইনভয়েস সেটিংস</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          এই তথ্যগুলো আপনার প্রতিটি প্রিন্ট ইনভয়েসে দেখা যাবে।
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        {error ? (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              দোকান / প্রতিষ্ঠানের নাম *
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.shopName}
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">মালিকের নাম *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.ownerName}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">দোকানের মোবাইল</label>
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
            <label className="block text-xs font-medium text-slate-600 mb-1">
              ইনভয়েস কোড (যেমন: INV)
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.invoicePrefix}
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">দোকানের ঠিকানা</label>
          <input
            type="text"
            maxLength={FIELD_LIMITS.address}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="যেমন: বাজার রোড, মিরপুর ১০, ঢাকা"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            ইনভয়েসের নিচে লেখা বার্তা
          </label>
          <textarea
            rows={2}
            maxLength={FIELD_LIMITS.invoiceNote}
            value={invoiceNote}
            onChange={(e) => setInvoiceNote(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors"
          >
            {saving ? 'সেভ হচ্ছে...' : 'তথ্য সেভ করুন'}
          </button>
        </div>
      </form>
    </div>
  );
}
