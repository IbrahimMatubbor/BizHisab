import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, FilePlus2, ReceiptText, UserPlus } from 'lucide-react';
import {
  INVOICE_STATUS_LABELS,
  Invoice,
  NavTab,
  Product,
  Expense,
} from '../types';
import {
  formatCurrency,
  formatDisplayDate,
  formatNumber,
  formatShortDay,
  getLastNDaysISO,
  getMonthPrefix,
  getTodayISO,
} from '../lib/utils';

interface DashboardViewProps {
  invoices: Invoice[];
  expenses: Expense[];
  products: Product[];
  onNavigate: (tab: NavTab) => void;
  onNewInvoice: () => void;
  onViewInvoice: (invoice: Invoice) => void;
  onSeedSample: () => void;
  seeding: boolean;
}

export function DashboardView({
  invoices,
  expenses,
  products,
  onNavigate,
  onNewInvoice,
  onViewInvoice,
  onSeedSample,
  seeding,
}: DashboardViewProps) {
  const today = getTodayISO();
  const thisMonth = getMonthPrefix(today);

  const metrics = useMemo(() => {
    let todaySales = 0;
    let monthSales = 0;
    let totalDue = 0;
    let monthExpenses = 0;

    for (const inv of invoices) {
      if (inv.date === today) todaySales += inv.total;
      if (inv.date.startsWith(thisMonth)) monthSales += inv.total;
      totalDue += inv.dueAmount;
    }

    for (const exp of expenses) {
      if (exp.date.startsWith(thisMonth)) monthExpenses += exp.amount;
    }

    return {
      todaySales,
      monthSales,
      totalDue,
      monthExpenses,
      netProfit: monthSales - monthExpenses,
    };
  }, [invoices, expenses, today, thisMonth]);

  const chartData = useMemo(() => {
    const days = getLastNDaysISO(7);
    const salesByDay = new Map<string, number>();
    const expByDay = new Map<string, number>();

    for (const inv of invoices) {
      salesByDay.set(inv.date, (salesByDay.get(inv.date) || 0) + inv.total);
    }
    for (const exp of expenses) {
      expByDay.set(exp.date, (expByDay.get(exp.date) || 0) + exp.amount);
    }

    return days.map((d) => ({
      date: formatShortDay(d),
      sales: salesByDay.get(d) || 0,
      expense: expByDay.get(d) || 0,
    }));
  }, [invoices, expenses]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.minStock).slice(0, 5),
    [products]
  );

  const recentInvoices = useMemo(
    () =>
      [...invoices]
        .sort((a, b) => (b.date + b.invoiceNumber).localeCompare(a.date + a.invoiceNumber))
        .slice(0, 6),
    [invoices]
  );

  const isEmptyShop = invoices.length === 0 && products.length === 0 && expenses.length === 0;

  return (
    <div className="space-y-6">
      {/* First-time helpful welcome banner (compact & optional) */}
      {isEmptyShop ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              আপনার দোকানের হিসাব শুরু করুন
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              সরাসরি নতুন ইনভয়েস বানান, অথবা অ্যাপটি কীভাবে কাজ করে তা দেখতে এক ক্লিকে নমুনা হিসাব যোগ করুন।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSeedSample}
              disabled={seeding}
              className="px-4 py-2 text-sm font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {seeding ? 'যোগ হচ্ছে...' : 'নমুনা ডেটা যোগ করুন'}
            </button>
            <button
              type="button"
              onClick={onNewInvoice}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4" />
              প্রথম ইনভয়েস তৈরি করুন
            </button>
          </div>
        </div>
      ) : null}

      {/* 4-column flat KPI summary row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">আজকের বিক্রি</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatCurrency(metrics.todaySales)}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            চলতি মাস: {formatCurrency(metrics.monthSales)}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">মোট পাওনা (বাকি)</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-2 ${
              metrics.totalDue > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {formatCurrency(metrics.totalDue)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="text-xs text-teal-700 hover:underline mt-1 inline-flex items-center gap-0.5"
          >
            বাকি খাতা দেখুন
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">এই মাসের খরচ</p>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-2">
            {formatCurrency(metrics.monthExpenses)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="text-xs text-teal-700 hover:underline mt-1 inline-flex items-center gap-0.5"
          >
            খরচের তালিকা দেখুন
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">এই মাসের নিট লাভ</p>
          <p
            className={`text-2xl font-bold font-mono tabular-nums mt-2 ${
              metrics.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatCurrency(metrics.netProfit)}
          </p>
          <p className="text-xs text-slate-500 mt-1">বিক্রি থেকে খরচ বাদ দিয়ে</p>
        </div>
      </div>

      {/* Main Content Split: Chart + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">শেষ ৭ দিনের বিক্রি ও খরচ</h2>
              <p className="text-xs text-slate-500 mt-0.5">দৈনিক আয়-ব্যয়ের সহজ তুলনা</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-700" aria-hidden="true" />
                বিক্রি
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" aria-hidden="true" />
                খরচ
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                  tickFormatter={(v) => `৳${v}`}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(Number(value) || 0),
                    name === 'sales' ? 'বিক্রি' : 'খরচ',
                  ]}
                />
                <Bar dataKey="sales" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" fill="#cbd5e1" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right column: Quick actions + Low stock alerts */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">দ্রুত কাজ</h2>
            <div className="space-y-2">
              <button
                type="button"
                onClick={onNewInvoice}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <FilePlus2 className="w-4 h-4" />
                  নতুন ইনভয়েস বানান
                </span>
                <ArrowUpRight className="w-4 h-4 opacity-80" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <ReceiptText className="w-4 h-4 text-slate-500" />
                  খরচ লিখুন
                </span>
                <ArrowUpRight className="w-4 h-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('customers')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-slate-500" />
                  কাস্টমার যোগ করুন
                </span>
                <ArrowUpRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-slate-900">কম স্টক সতর্কতা</h2>
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                সব পণ্য
              </button>
            </div>
            {lowStockProducts.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">সব পণ্যের স্টক ঠিক আছে।</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {lowStockProducts.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500">ন্যূনতম: {formatNumber(item.minStock)}</p>
                    </div>
                    <span className="text-sm font-mono font-semibold text-amber-700 tabular-nums shrink-0">
                      {formatNumber(item.stock)} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Invoices Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">সাম্প্রতিক ইনভয়েস</h2>
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            সব দেখুন
          </button>
        </div>

        {recentInvoices.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-slate-500 mb-3">এখনও কোনো ইনভয়েস তৈরি হয়নি।</p>
            <button
              type="button"
              onClick={onNewInvoice}
              className="px-4 py-2 text-sm font-medium text-teal-700 border border-teal-200 bg-teal-50 rounded-lg hover:bg-teal-100 transition-colors"
            >
              নতুন ইনভয়েস তৈরি করুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-5 text-left font-medium">ইনভয়েস নং</th>
                  <th className="py-2.5 px-4 text-left font-medium">ক্রেতা</th>
                  <th className="py-2.5 px-4 text-left font-medium">তারিখ</th>
                  <th className="py-2.5 px-4 text-right font-medium">মোট বিল</th>
                  <th className="py-2.5 px-4 text-right font-medium">বাকি</th>
                  <th className="py-2.5 px-5 text-left font-medium">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentInvoices.map((inv) => {
                  const statusClass =
                    inv.status === 'paid'
                      ? 'text-emerald-700'
                      : inv.status === 'partial'
                        ? 'text-amber-700'
                        : 'text-red-600';
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onViewInvoice(inv)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-slate-900 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                        {inv.customerName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDisplayDate(inv.date)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCurrency(inv.total)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(inv.dueAmount)}
                      </td>
                      <td className={`py-3 px-5 font-medium whitespace-nowrap ${statusClass}`}>
                        {INVOICE_STATUS_LABELS[inv.status]}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
