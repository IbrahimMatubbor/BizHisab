import React, { useMemo, useState } from 'react';
import { Download, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABELS,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  FIELD_LIMITS,
  PAYMENT_METHOD_LABELS,
} from '../types';
import { createExpense, removeExpense, updateExpense } from '../lib/firestoreService';
import {
  downloadCsv,
  formatCurrency,
  formatDisplayDate,
  getMonthPrefix,
  getReadableErrorMessage,
  getTodayISO,
} from '../lib/utils';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';

interface ExpensesViewProps {
  uid: string;
  expenses: Expense[];
  onNotify: (msg: string) => void;
}

export function ExpensesView({ uid, expenses, onNotify }: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('other');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const thisMonth = getMonthPrefix();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...expenses]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((exp) => {
        if (categoryFilter !== 'all' && exp.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          exp.title.toLowerCase().includes(q) ||
          exp.note.toLowerCase().includes(q) ||
          EXPENSE_CATEGORY_LABELS[exp.category].toLowerCase().includes(q)
        );
      });
  }, [expenses, search, categoryFilter]);

  const monthTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.date.startsWith(thisMonth))
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, thisMonth]
  );

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered]
  );

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory('other');
    setAmount('');
    setDate(getTodayISO());
    setPaymentMethod('cash');
    setNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setTitle(exp.title);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setDate(exp.date);
    setPaymentMethod(exp.paymentMethod);
    setNote(exp.note);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!title.trim() || !Number.isFinite(numeric) || numeric <= 0) {
      setFormError('সঠিক বিবরণ ও টাকার পরিমাণ লিখুন।');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload = {
      title: title.trim(),
      category,
      amount: numeric,
      date,
      paymentMethod,
      note: note.trim(),
    };
    try {
      if (editing) {
        await updateExpense(uid, editing.id, payload);
        onNotify('খরচের তথ্য আপডেট হয়েছে।');
      } else {
        await createExpense(uid, payload);
        onNotify('নতুন খরচ যোগ হয়েছে।');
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
      await removeExpense(uid, deleteTarget.id);
      setDeleteTarget(null);
      onNotify('খরচটি মুছে ফেলা হয়েছে।');
    } catch (err) {
      onNotify(getReadableErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'expenses-hisabkhata.csv',
      ['তারিখ', 'বিবরণ', 'খাত', 'টাকা', 'মাধ্যম', 'নোট'],
      filtered.map((e) => [
        e.date,
        e.title,
        EXPENSE_CATEGORY_LABELS[e.category],
        e.amount,
        PAYMENT_METHOD_LABELS[e.paymentMethod],
        e.note,
      ])
    );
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
              placeholder="খরচের বিবরণ খুঁজুন"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">সব খাত</option>
            {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {EXPENSE_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {filtered.length > 0 ? (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
          ) : null}
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            নতুন খরচ লিখুন
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-slate-600">
        <span>
          এই মাসের মোট খরচ:{' '}
          <strong className="font-mono text-slate-900 tabular-nums">
            {formatCurrency(monthTotal)}
          </strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          তালিকার মোট:{' '}
          <strong className="font-mono text-slate-900 tabular-nums">
            {formatCurrency(filteredTotal)}
          </strong>
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-500 mb-3">কোনো খরচের হিসাব পাওয়া যায়নি।</p>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              প্রথম খরচ লিখুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 text-left font-medium">তারিখ</th>
                  <th className="py-3 px-4 text-left font-medium">বিবরণ</th>
                  <th className="py-3 px-4 text-left font-medium">খাত</th>
                  <th className="py-3 px-4 text-left font-medium">মাধ্যম</th>
                  <th className="py-3 px-4 text-right font-medium">টাকা</th>
                  <th className="py-3 px-4 text-right font-medium">কাজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {formatDisplayDate(exp.date)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{exp.title}</div>
                      {exp.note ? (
                        <div className="text-xs text-slate-500 truncate max-w-[260px]">
                          {exp.note}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {EXPENSE_CATEGORY_LABELS[exp.category]}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {PAYMENT_METHOD_LABELS[exp.paymentMethod]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(exp)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          aria-label="সম্পাদনা করুন"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(exp)}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'খরচ পরিবর্তন করুন' : 'নতুন খরচ লিখুন'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {formError}
            </div>
          ) : null}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">খরচের বিবরণ *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.expenseTitle}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: দোকানের বিদ্যুৎ বিল"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">খাত</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {EXPENSE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">টাকা (৳) *</label>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">তারিখ *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">মাধ্যম</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as ExpensePaymentMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="cash">নগদ</option>
                <option value="bkash">বিকাশ</option>
                <option value="nagad">নগদ ওয়ালেট</option>
                <option value="bank">ব্যাংক</option>
              </select>
            </div>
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="খরচটি মুছবেন?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" (${formatCurrency(deleteTarget.amount)}) স্থায়ীভাবে মুছে যাবে।`
            : ''
        }
        loading={deleting}
      />
    </div>
  );
}
