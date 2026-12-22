import React, { useMemo, useState } from 'react';
import { Edit2, Minus, Plus, Search, Trash2 } from 'lucide-react';
import {
  FIELD_LIMITS,
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  Product,
} from '../types';
import {
  adjustProductStock,
  createProduct,
  removeProduct,
  updateProduct,
} from '../lib/firestoreService';
import { formatCurrency, formatNumber, getReadableErrorMessage } from '../lib/utils';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';

interface ProductsViewProps {
  uid: string;
  products: Product[];
  onNotify: (msg: string) => void;
}

export function ProductsView({ uid, products, onNotify }: ProductsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(PRODUCT_CATEGORIES[0]);
  const [unit, setUnit] = useState<string>(PRODUCT_UNITS[0]);
  const [buyPrice, setBuyPrice] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [stock, setStock] = useState('');
  const [minStock, setMinStock] = useState('5');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>(products.map((p) => p.category));
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...products]
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter((p) => {
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (lowStockOnly && p.stock > p.minStock) return false;
        if (!q) return true;
        return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
      });
  }, [products, search, categoryFilter, lowStockOnly]);

  const stockValue = useMemo(
    () => filtered.reduce((sum, p) => sum + p.buyPrice * p.stock, 0),
    [filtered]
  );

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCategory(PRODUCT_CATEGORIES[0]);
    setUnit(PRODUCT_UNITS[0]);
    setBuyPrice('');
    setSellPrice('');
    setStock('');
    setMinStock('5');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setUnit(p.unit);
    setBuyPrice(String(p.buyPrice));
    setSellPrice(String(p.sellPrice));
    setStock(String(p.stock));
    setMinStock(String(p.minStock));
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('পণ্যের নাম লিখুন।');
      return;
    }
    setSaving(true);
    setFormError('');
    const payload = {
      name: name.trim(),
      category: category.trim() || 'অন্যান্য',
      unit: unit.trim() || 'পিস',
      buyPrice: Math.max(0, Number(buyPrice) || 0),
      sellPrice: Math.max(0, Number(sellPrice) || 0),
      stock: Math.max(0, Number(stock) || 0),
      minStock: Math.max(0, Number(minStock) || 0),
    };
    try {
      if (editing) {
        await updateProduct(uid, editing.id, payload);
        onNotify('পণ্যের তথ্য আপডেট হয়েছে।');
      } else {
        await createProduct(uid, payload);
        onNotify('নতুন পণ্য যোগ হয়েছে।');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStock = async (p: Product, delta: number) => {
    const next = Math.max(0, p.stock + delta);
    try {
      await adjustProductStock(uid, p.id, next);
    } catch (err) {
      onNotify(getReadableErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeProduct(uid, deleteTarget.id);
      setDeleteTarget(null);
      onNotify('পণ্যটি মুছে ফেলা হয়েছে।');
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
              placeholder="পণ্যের নাম খুঁজুন"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">সব ক্যাটাগরি</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              lowStockOnly
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            শুধু কম স্টক
          </button>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap self-start lg:self-auto"
        >
          <Plus className="w-4 h-4" />
          নতুন পণ্য যোগ করুন
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-slate-600">
        <span>
          মোট পণ্য: <strong className="font-mono text-slate-900 tabular-nums">{filtered.length}</strong>
        </span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>
          মোট স্টক মূল্য (ক্রয়মূল্যে):{' '}
          <strong className="font-mono text-slate-900 tabular-nums">{formatCurrency(stockValue)}</strong>
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-500 mb-3">এখনও কোনো পণ্য যোগ করা হয়নি।</p>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              প্রথম পণ্য যোগ করুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 text-left font-medium">পণ্যের নাম</th>
                  <th className="py-3 px-4 text-left font-medium">ক্যাটাগরি</th>
                  <th className="py-3 px-4 text-right font-medium">ক্রয়মূল্য</th>
                  <th className="py-3 px-4 text-right font-medium">বিক্রয়মূল্য</th>
                  <th className="py-3 px-4 text-center font-medium">বর্তমান স্টক</th>
                  <th className="py-3 px-4 text-right font-medium">কাজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const isLow = p.stock <= p.minStock;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {p.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{p.category}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatCurrency(p.buyPrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(p.sellPrice)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleQuickStock(p, -1)}
                            className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-100 transition-colors"
                            aria-label="স্টক কমান"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`min-w-[70px] font-mono tabular-nums font-semibold ${
                              isLow ? 'text-amber-700' : 'text-slate-900'
                            }`}
                          >
                            {formatNumber(p.stock)} {p.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQuickStock(p, 1)}
                            className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-100 transition-colors"
                            aria-label="স্টক বাড়ান"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        {isLow ? (
                          <div className="text-[11px] text-amber-700 mt-0.5">কম স্টক</div>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                            aria-label="সম্পাদনা করুন"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            aria-label="মুছে ফেলুন"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'পণ্যের তথ্য পরিবর্তন করুন' : 'নতুন পণ্য যোগ করুন'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {formError}
            </div>
          ) : null}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">পণ্যের নাম *</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.productName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="যেমন: মিনিকেট চাল (৫ কেজি)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ক্যাটাগরি</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">একক</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ক্রয়মূল্য (৳)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                বিক্রয়মূল্য (৳) *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">বর্তমান স্টক</label>
              <input
                type="number"
                min="0"
                step="any"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                সতর্কতা সীমা (কম স্টক)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-3">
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
        title="পণ্যটি মুছবেন?"
        description={
          deleteTarget ? `"${deleteTarget.name}" স্থায়ীভাবে তালিকা থেকে মুছে যাবে।` : ''
        }
        loading={deleting}
      />
    </div>
  );
}
