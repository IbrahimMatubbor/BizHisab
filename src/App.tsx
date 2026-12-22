import React, { useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  ReceiptText,
  Settings,
  Users,
  X,
} from 'lucide-react';
import {
  Customer,
  Expense,
  Invoice,
  NavTab,
  Product,
  UserProfile,
} from './types';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './lib/firebase';
import { ensureUserProfile, seedSampleShopData } from './lib/firestoreService';
import { getReadableErrorMessage } from './lib/utils';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardView } from './components/DashboardView';
import { InvoicesView } from './components/InvoicesView';
import { ProductsView } from './components/ProductsView';
import { CustomersView } from './components/CustomersView';
import { ExpensesView } from './components/ExpensesView';
import { ReportsView, SettingsView } from './components/ReportsSettingsView';
import { InvoiceFormModal } from './components/InvoiceFormModal';
import { InvoicePrintModal } from './components/InvoicePrintModal';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  { id: 'invoices', label: 'ইনভয়েস ও বিল', icon: FileText },
  { id: 'products', label: 'পণ্য ও স্টক', icon: Package },
  { id: 'customers', label: 'কাস্টমার ও বাকি', icon: Users },
  { id: 'expenses', label: 'দৈনিক খরচ', icon: ReceiptText },
  { id: 'reports', label: 'রিপোর্ট', icon: BarChart3 },
  { id: 'settings', label: 'দোকান সেটিংস', icon: Settings },
];

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'ড্যাশবোর্ড',
  invoices: 'ইনভয়েস ও বিলিং',
  products: 'পণ্য ও স্টক তালিকা',
  customers: 'কাস্টমার ও বাকি খাতা',
  expenses: 'দৈনিক খরচের হিসাব',
  reports: 'লাভ-ক্ষতি ও রিপোর্ট',
  settings: 'দোকানের সেটিংস',
};

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load user shop profile + live Firestore listeners once signed in
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setProfile(null);
      setProducts([]);
      setCustomers([]);
      setInvoices([]);
      setExpenses([]);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    setDataLoading(true);

    ensureUserProfile(uid, user?.displayName)
      .then((initial) => {
        if (!cancelled) setProfile(initial);
      })
      .catch((err) => {
        console.error(err);
      });

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'users', uid, 'products'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        setDataLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/products`)
    );

    const unsubCustomers = onSnapshot(
      query(collection(db, 'users', uid, 'customers'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setCustomers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/customers`)
    );

    const unsubInvoices = onSnapshot(
      query(collection(db, 'users', uid, 'invoices'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setInvoices(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/invoices`)
    );

    const unsubExpenses = onSnapshot(
      query(collection(db, 'users', uid, 'expenses'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setExpenses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/expenses`)
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubProducts();
      unsubCustomers();
      unsubInvoices();
      unsubExpenses();
    };
  }, [authReady, uid, user?.displayName]);

  const handleGoogleLogin = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (code === 'auth/popup-closed-by-user') {
        setAuthError(
          'লগইন উইন্ডো বন্ধ করা হয়েছিল। আবার "Google দিয়ে শুরু করুন" বাটনে ক্লিক করে অ্যাকাউন্ট নির্বাচন করুন।'
        );
      } else if (code === 'auth/cancelled-popup-request') {
        // Ignore duplicate popup trigger without error banner.
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'ব্রাউজার পপ-আপ ব্লক করেছে। ব্রাউজারের সেটিংস থেকে পপ-আপ চালু করে আবার চেষ্টা করুন।'
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
      } else {
        console.error('Login error:', err);
        setAuthError('লগইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setActiveTab('dashboard');
    } catch (err) {
      showToast(getReadableErrorMessage(err));
    }
  };

  const handleSeedSample = async () => {
    if (!uid || !profile) return;
    setSeeding(true);
    try {
      await seedSampleShopData(uid, profile);
      showToast('নমুনা ডেটা সফলভাবে যোগ হয়েছে।');
    } catch (err) {
      showToast(getReadableErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">হিসাবখাতা চালু হচ্ছে...</div>
      </div>
    );
  }

  // Welcoming Bengali Sign-In Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 text-slate-900 font-bold text-xl whitespace-nowrap shrink-0">
            <BookOpen className="w-6 h-6 text-teal-700" />
            হিসাবখাতা
          </div>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {signingIn ? 'প্রবেশ হচ্ছে...' : 'লগইন করুন'}
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <h1
              className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 leading-[1.25] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              দোকান ও ব্যবসার প্রতিদিনের হিসাব, ইনভয়েস ও বাকি খাতা এক জায়গায়
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              খাতা-কলমের ঝামেলা ছাড়াই বিক্রি, পণ্যের স্টক, কাস্টমারের বাকি এবং দোকানের খরচ হিসাব করুন। প্রতিটি বিল এক ক্লিকে প্রিন্ট বা PDF করতে পারবেন।
            </p>

            {authError ? (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 max-w-md">
                {authError}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-3 px-6 py-3 text-base font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {signingIn ? 'লগইন হচ্ছে...' : 'Google দিয়ে শুরু করুন'}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              আপনার সকল ব্যবসার তথ্য আপনার নিজের Google অ্যাকাউন্টের সাথে নিরাপদে সংরক্ষিত থাকবে।
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs text-slate-500">নমুনা হিসাব সারাংশ</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">রহমান ট্রেডার্স</p>
                </div>
                <span className="font-mono text-xs text-slate-500">আজকের হিসাব</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="py-2">
                  <p className="text-xs text-slate-500">আজকের বিক্রি</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    ৳14,850
                  </p>
                </div>
                <div className="py-2">
                  <p className="text-xs text-slate-500">মোট পাওনা</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-red-600 mt-1">
                    ৳3,200
                  </p>
                </div>
                <div className="py-2">
                  <p className="text-xs text-slate-500">মাসিক খরচ</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    ৳8,400
                  </p>
                </div>
                <div className="py-2">
                  <p className="text-xs text-slate-500">নিট লাভ</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    ৳26,950
                  </p>
                </div>
              </div>
              <div className="border-t border-slate-200 pt-4 text-xs text-slate-500 flex items-center justify-between">
                <span>ইনভয়েস · স্টক · বাকি খাতা</span>
                <span>বাংলায় সহজ ব্যবহার</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const effectiveProfile: UserProfile = profile || {
    ownerId: user.uid,
    shopName: 'আমার দোকান',
    ownerName: user.displayName || 'মালিক',
    phone: '',
    address: '',
    invoicePrefix: 'INV',
    invoiceNote: 'আমাদের কাছ থেকে কেনাকাটার জন্য ধন্যবাদ।',
    nextInvoiceSeq: 1,
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-slate-200 no-print">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200 shrink-0">
          <BookOpen className="w-5 h-5 text-teal-700 shrink-0" />
          <span className="text-lg font-bold text-slate-900 truncate">হিসাবখাতা</span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 shrink-0 space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {effectiveProfile.shopName}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            লগআউট
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-slate-900/40 no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white flex flex-col border-r border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
                <BookOpen className="w-5 h-5 text-teal-700" />
                হিসাবখাতা
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="মেনু বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2">
              <p className="text-xs text-slate-500 truncate">{effectiveProfile.shopName}</p>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                লগআউট
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="মেনু খুলুন"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-slate-900 truncate">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setInvoiceModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            নতুন ইনভয়েস
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto no-print">
          {dataLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : null}

          {!dataLoading && activeTab === 'dashboard' ? (
            <DashboardView
              invoices={invoices}
              expenses={expenses}
              products={products}
              onNavigate={setActiveTab}
              onNewInvoice={() => setInvoiceModalOpen(true)}
              onViewInvoice={(inv) => setPreviewInvoice(inv)}
              onSeedSample={handleSeedSample}
              seeding={seeding}
            />
          ) : null}

          {!dataLoading && activeTab === 'invoices' ? (
            <InvoicesView
              uid={user.uid}
              invoices={invoices}
              onNewInvoice={() => setInvoiceModalOpen(true)}
              onViewInvoice={(inv) => setPreviewInvoice(inv)}
              onNotify={showToast}
            />
          ) : null}

          {!dataLoading && activeTab === 'products' ? (
            <ProductsView uid={user.uid} products={products} onNotify={showToast} />
          ) : null}

          {!dataLoading && activeTab === 'customers' ? (
            <CustomersView
              uid={user.uid}
              customers={customers}
              invoices={invoices}
              onViewInvoice={(inv) => setPreviewInvoice(inv)}
              onNotify={showToast}
            />
          ) : null}

          {!dataLoading && activeTab === 'expenses' ? (
            <ExpensesView uid={user.uid} expenses={expenses} onNotify={showToast} />
          ) : null}

          {!dataLoading && activeTab === 'reports' ? (
            <ReportsView invoices={invoices} expenses={expenses} />
          ) : null}

          {!dataLoading && activeTab === 'settings' ? (
            <SettingsView
              uid={user.uid}
              profile={effectiveProfile}
              onUpdated={(next) =>
                setProfile((prev) => ({ ...(prev || effectiveProfile), ...next }))
              }
              onNotify={showToast}
            />
          ) : null}
        </main>
      </div>

      {/* Create Invoice Modal */}
      <InvoiceFormModal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        uid={user.uid}
        profile={effectiveProfile}
        products={products}
        customers={customers}
        onCreated={(created) => {
          setPreviewInvoice(created);
          showToast(`ইনভয়েস ${created.invoiceNumber} তৈরি হয়েছে।`);
        }}
      />

      {/* Invoice Print Preview */}
      <InvoicePrintModal
        invoice={previewInvoice}
        profile={effectiveProfile}
        onClose={() => setPreviewInvoice(null)}
      />

      {/* Toast Notification */}
      {toast ? (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm font-medium px-4 py-2.5 rounded-lg shadow-lg no-print">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
