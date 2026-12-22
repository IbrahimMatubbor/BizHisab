import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Customer,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  FIELD_LIMITS,
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  PaymentMethod,
  Product,
  UserProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildInvoiceNumber, getLastNDaysISO, sanitizePrefix, sanitizeString } from './utils';

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export async function ensureUserProfile(
  uid: string,
  displayName?: string | null
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const initial: UserProfile = {
      ownerId: uid,
      shopName: 'আমার দোকান',
      ownerName: sanitizeString(displayName || 'মালিক', FIELD_LIMITS.ownerName) || 'মালিক',
      phone: '',
      address: '',
      invoicePrefix: 'INV',
      invoiceNote: 'আমাদের কাছ থেকে কেনাকাটার জন্য ধন্যবাদ।',
      nextInvoiceSeq: 1,
    };
    await setDoc(ref, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function saveShopSettings(
  uid: string,
  data: Pick<
    UserProfile,
    'shopName' | 'ownerName' | 'phone' | 'address' | 'invoicePrefix' | 'invoiceNote'
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      shopName: sanitizeString(data.shopName, FIELD_LIMITS.shopName) || 'আমার দোকান',
      ownerName: sanitizeString(data.ownerName, FIELD_LIMITS.ownerName) || 'মালিক',
      phone: sanitizeString(data.phone, FIELD_LIMITS.phone),
      address: sanitizeString(data.address, FIELD_LIMITS.address),
      invoicePrefix: sanitizePrefix(data.invoicePrefix),
      invoiceNote: sanitizeString(data.invoiceNote, FIELD_LIMITS.invoiceNote),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Products ----
export interface ProductInput {
  name: string;
  category: string;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
}

export async function createProduct(uid: string, input: ProductInput): Promise<void> {
  const path = `users/${uid}/products`;
  try {
    const newRef = doc(collection(db, 'users', uid, 'products'));
    await setDoc(newRef, {
      ownerId: uid,
      name: sanitizeString(input.name, FIELD_LIMITS.productName),
      category: sanitizeString(input.category, FIELD_LIMITS.category) || 'অন্যান্য',
      unit: sanitizeString(input.unit, FIELD_LIMITS.unit) || 'পিস',
      buyPrice: Math.max(0, round2(input.buyPrice)),
      sellPrice: Math.max(0, round2(input.sellPrice)),
      stock: Math.max(0, round2(input.stock)),
      minStock: Math.max(0, round2(input.minStock)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  uid: string,
  productId: string,
  input: ProductInput
): Promise<void> {
  const path = `users/${uid}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'products', productId), {
      name: sanitizeString(input.name, FIELD_LIMITS.productName),
      category: sanitizeString(input.category, FIELD_LIMITS.category) || 'অন্যান্য',
      unit: sanitizeString(input.unit, FIELD_LIMITS.unit) || 'পিস',
      buyPrice: Math.max(0, round2(input.buyPrice)),
      sellPrice: Math.max(0, round2(input.sellPrice)),
      stock: Math.max(0, round2(input.stock)),
      minStock: Math.max(0, round2(input.minStock)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adjustProductStock(
  uid: string,
  productId: string,
  newStock: number
): Promise<void> {
  const path = `users/${uid}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'products', productId), {
      stock: Math.max(0, round2(newStock)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProduct(uid: string, productId: string): Promise<void> {
  const path = `users/${uid}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Customers ----
export interface CustomerInput {
  name: string;
  phone: string;
  address: string;
  note: string;
}

export async function createCustomer(uid: string, input: CustomerInput): Promise<void> {
  const path = `users/${uid}/customers`;
  try {
    const newRef = doc(collection(db, 'users', uid, 'customers'));
    await setDoc(newRef, {
      ownerId: uid,
      name: sanitizeString(input.name, FIELD_LIMITS.customerName),
      phone: sanitizeString(input.phone, FIELD_LIMITS.phone),
      address: sanitizeString(input.address, FIELD_LIMITS.address),
      note: sanitizeString(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomer(
  uid: string,
  customerId: string,
  input: CustomerInput
): Promise<void> {
  const path = `users/${uid}/customers/${customerId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'customers', customerId), {
      name: sanitizeString(input.name, FIELD_LIMITS.customerName),
      phone: sanitizeString(input.phone, FIELD_LIMITS.phone),
      address: sanitizeString(input.address, FIELD_LIMITS.address),
      note: sanitizeString(input.note, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCustomer(uid: string, customerId: string): Promise<void> {
  const path = `users/${uid}/customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Invoices ----
export interface InvoiceInput {
  customerId: string;
  customerName: string;
  customerPhone: string;
  date: string;
  discount: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  note: string;
  items: InvoiceItem[];
}

export async function createInvoiceBatch(
  uid: string,
  profile: UserProfile,
  products: Product[],
  input: InvoiceInput
): Promise<Invoice> {
  const path = `users/${uid}/invoices`;
  try {
    const cleanItems: InvoiceItem[] = input.items
      .slice(0, FIELD_LIMITS.invoiceItemsMax)
      .map((item) => {
        const qty = Math.max(0.01, round2(item.qty));
        const price = Math.max(0, round2(item.price));
        return {
          productId: sanitizeString(item.productId || '', 128),
          name: sanitizeString(item.name, FIELD_LIMITS.productName),
          unit: sanitizeString(item.unit, FIELD_LIMITS.unit) || 'পিস',
          qty,
          price,
          total: round2(qty * price),
        };
      });

    const subtotal = round2(cleanItems.reduce((sum, it) => sum + it.total, 0));
    const discount = Math.min(subtotal, Math.max(0, round2(input.discount)));
    const total = round2(Math.max(0, subtotal - discount));
    const paidAmount = Math.min(total, Math.max(0, round2(input.paidAmount)));
    const dueAmount = round2(Math.max(0, total - paidAmount));

    let status: InvoiceStatus = 'unpaid';
    if (dueAmount <= 0) {
      status = 'paid';
    } else if (paidAmount > 0) {
      status = 'partial';
    }

    const invoiceNumber = buildInvoiceNumber(profile.invoicePrefix, profile.nextInvoiceSeq);
    const batch = writeBatch(db);
    const invoiceRef = doc(collection(db, 'users', uid, 'invoices'));

    const payload = {
      ownerId: uid,
      invoiceNumber,
      customerId: sanitizeString(input.customerId, 128),
      customerName: sanitizeString(input.customerName, FIELD_LIMITS.customerName) || 'নগদ কাস্টমার',
      customerPhone: sanitizeString(input.customerPhone, FIELD_LIMITS.phone),
      date: input.date,
      subtotal,
      discount,
      total,
      paidAmount,
      dueAmount,
      status,
      paymentMethod: paidAmount === 0 ? 'due' : input.paymentMethod,
      note: sanitizeString(input.note, FIELD_LIMITS.note),
      items: cleanItems,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(invoiceRef, payload);

    // Advance invoice sequence counter atomically
    batch.update(doc(db, 'users', uid), {
      nextInvoiceSeq: increment(1),
      updatedAt: serverTimestamp(),
    });

    // Deduct stock for linked inventory items
    const productMap = new Map<string, number>();
    for (const p of products) {
      productMap.set(p.id, p.stock);
    }
    const qtyByProduct = new Map<string, number>();
    for (const it of cleanItems) {
      if (it.productId && productMap.has(it.productId)) {
        qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) || 0) + it.qty);
      }
    }
    for (const [prodId, soldQty] of qtyByProduct.entries()) {
      const currentStock = productMap.get(prodId) ?? 0;
      const nextStock = Math.max(0, round2(currentStock - soldQty));
      batch.update(doc(db, 'users', uid, 'products', prodId), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      id: invoiceRef.id,
      ownerId: payload.ownerId,
      invoiceNumber: payload.invoiceNumber,
      customerId: payload.customerId,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      date: payload.date,
      subtotal: payload.subtotal,
      discount: payload.discount,
      total: payload.total,
      paidAmount: payload.paidAmount,
      dueAmount: payload.dueAmount,
      status: payload.status,
      paymentMethod: payload.paymentMethod,
      note: payload.note,
      items: payload.items,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function collectInvoicePayment(
  uid: string,
  invoice: Invoice,
  addPayment: number,
  paymentMethod: PaymentMethod,
  note?: string
): Promise<void> {
  const path = `users/${uid}/invoices/${invoice.id}`;
  try {
    const payment = Math.max(0, round2(addPayment));
    const nextPaid = Math.min(invoice.total, round2(invoice.paidAmount + payment));
    const nextDue = round2(Math.max(0, invoice.total - nextPaid));
    const nextStatus: InvoiceStatus = nextDue <= 0 ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';

    await updateDoc(doc(db, 'users', uid, 'invoices', invoice.id), {
      paidAmount: nextPaid,
      dueAmount: nextDue,
      status: nextStatus,
      paymentMethod: paymentMethod === 'due' ? 'cash' : paymentMethod,
      note: sanitizeString(note ?? invoice.note, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeInvoice(uid: string, invoiceId: string): Promise<void> {
  const path = `users/${uid}/invoices/${invoiceId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'invoices', invoiceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Expenses ----
export interface ExpenseInput {
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  paymentMethod: ExpensePaymentMethod;
  note: string;
}

export async function createExpense(uid: string, input: ExpenseInput): Promise<void> {
  const path = `users/${uid}/expenses`;
  try {
    const newRef = doc(collection(db, 'users', uid, 'expenses'));
    await setDoc(newRef, {
      ownerId: uid,
      title: sanitizeString(input.title, FIELD_LIMITS.expenseTitle),
      category: input.category,
      amount: Math.max(0.01, round2(input.amount)),
      date: input.date,
      paymentMethod: input.paymentMethod,
      note: sanitizeString(input.note, FIELD_LIMITS.note),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(
  uid: string,
  expenseId: string,
  input: ExpenseInput
): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'expenses', expenseId), {
      title: sanitizeString(input.title, FIELD_LIMITS.expenseTitle),
      category: input.category,
      amount: Math.max(0.01, round2(input.amount)),
      date: input.date,
      paymentMethod: input.paymentMethod,
      note: sanitizeString(input.note, FIELD_LIMITS.note),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeExpense(uid: string, expenseId: string): Promise<void> {
  const path = `users/${uid}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Optional One-Click Demo Sample Seeding (exactly 10 docs) ----
export async function seedSampleShopData(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}`;
  try {
    const days = getLastNDaysISO(5);
    const batch = writeBatch(db);

    const p1Ref = doc(collection(db, 'users', uid, 'products'));
    const p2Ref = doc(collection(db, 'users', uid, 'products'));
    const p3Ref = doc(collection(db, 'users', uid, 'products'));

    batch.set(p1Ref, {
      ownerId: uid,
      name: 'মিনিকেট চাল (৫ কেজি)',
      category: 'মুদি ও খাদ্যপণ্য',
      unit: 'প্যাকেট',
      buyPrice: 360,
      sellPrice: 410,
      stock: 42,
      minStock: 10,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(p2Ref, {
      ownerId: uid,
      name: 'সয়াবিন তেল (২ লিটার)',
      category: 'মুদি ও খাদ্যপণ্য',
      unit: 'পিস',
      buyPrice: 330,
      sellPrice: 370,
      stock: 6,
      minStock: 12,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(p3Ref, {
      ownerId: uid,
      name: 'চিনি (১ কেজি)',
      category: 'মুদি ও খাদ্যপণ্য',
      unit: 'কেজি',
      buyPrice: 122,
      sellPrice: 140,
      stock: 55,
      minStock: 15,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const c1Ref = doc(collection(db, 'users', uid, 'customers'));
    const c2Ref = doc(collection(db, 'users', uid, 'customers'));
    batch.set(c1Ref, {
      ownerId: uid,
      name: 'রহিম স্টোর',
      phone: '01711-000111',
      address: 'মিরপুর ১০, ঢাকা',
      note: 'নিয়মিত পাইকারি কাস্টমার',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(c2Ref, {
      ownerId: uid,
      name: 'কামাল হোসেন',
      phone: '01819-222333',
      address: 'উত্তরা সেক্টর ৭',
      note: 'মাসের শুরুতে বাকি পরিশোধ করেন',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const inv1Ref = doc(collection(db, 'users', uid, 'invoices'));
    const inv2Ref = doc(collection(db, 'users', uid, 'invoices'));
    const inv3Ref = doc(collection(db, 'users', uid, 'invoices'));
    const baseSeq = profile.nextInvoiceSeq;

    batch.set(inv1Ref, {
      ownerId: uid,
      invoiceNumber: buildInvoiceNumber(profile.invoicePrefix, baseSeq),
      customerId: c1Ref.id,
      customerName: 'রহিম স্টোর',
      customerPhone: '01711-000111',
      date: days[1],
      subtotal: 4100,
      discount: 100,
      total: 4000,
      paidAmount: 4000,
      dueAmount: 0,
      status: 'paid',
      paymentMethod: 'bkash',
      note: 'সম্পূর্ণ পরিশোধিত',
      items: [
        {
          productId: p1Ref.id,
          name: 'মিনিকেট চাল (৫ কেজি)',
          unit: 'প্যাকেট',
          qty: 10,
          price: 410,
          total: 4100,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(inv2Ref, {
      ownerId: uid,
      invoiceNumber: buildInvoiceNumber(profile.invoicePrefix, baseSeq + 1),
      customerId: c2Ref.id,
      customerName: 'কামাল হোসেন',
      customerPhone: '01819-222333',
      date: days[3],
      subtotal: 2550,
      discount: 0,
      total: 2550,
      paidAmount: 1000,
      dueAmount: 1550,
      status: 'partial',
      paymentMethod: 'cash',
      note: 'বাকি টাকা শুক্রবার দেবেন',
      items: [
        {
          productId: p2Ref.id,
          name: 'সয়াবিন তেল (২ লিটার)',
          unit: 'পিস',
          qty: 5,
          price: 370,
          total: 1850,
        },
        {
          productId: p3Ref.id,
          name: 'চিনি (১ কেজি)',
          unit: 'কেজি',
          qty: 5,
          price: 140,
          total: 700,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(inv3Ref, {
      ownerId: uid,
      invoiceNumber: buildInvoiceNumber(profile.invoicePrefix, baseSeq + 2),
      customerId: '',
      customerName: 'নগদ কাস্টমার',
      customerPhone: '',
      date: days[4],
      subtotal: 1520,
      discount: 20,
      total: 1500,
      paidAmount: 1500,
      dueAmount: 0,
      status: 'paid',
      paymentMethod: 'cash',
      note: '',
      items: [
        {
          productId: p1Ref.id,
          name: 'মিনিকেট চাল (৫ কেজি)',
          unit: 'প্যাকেট',
          qty: 2,
          price: 410,
          total: 820,
        },
        {
          productId: p3Ref.id,
          name: 'চিনি (১ কেজি)',
          unit: 'কেজি',
          qty: 5,
          price: 140,
          total: 700,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const exp1Ref = doc(collection(db, 'users', uid, 'expenses'));
    const exp2Ref = doc(collection(db, 'users', uid, 'expenses'));
    batch.set(exp1Ref, {
      ownerId: uid,
      title: 'দোকান পরিবহন ভাড়া',
      category: 'transport',
      amount: 650,
      date: days[2],
      paymentMethod: 'cash',
      note: 'পাইকারি বাজার থেকে মাল আনা',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(exp2Ref, {
      ownerId: uid,
      title: 'দোকানের বিদ্যুৎ বিল',
      category: 'utility',
      amount: 1450,
      date: days[4],
      paymentMethod: 'bkash',
      note: 'মাসিক বিল',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Notice: rules allow nextInvoiceSeq == existing + 1 on single update, so keep user profile untouched or update separately
    await batch.commit();

    // Advance invoice sequence cleanly step by step (3 sequential increments to strictly obey rule)
    for (let i = 0; i < 3; i++) {
      await updateDoc(doc(db, 'users', uid), {
        nextInvoiceSeq: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type CustomerWithStats = Customer & {
  totalPurchased: number;
  totalPaid: number;
  totalDue: number;
  invoiceCount: number;
};
