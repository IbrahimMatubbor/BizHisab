import { Timestamp } from 'firebase/firestore';

export type NavTab =
  | 'dashboard'
  | 'invoices'
  | 'products'
  | 'customers'
  | 'expenses'
  | 'reports'
  | 'settings';

export type InvoiceStatus = 'paid' | 'partial' | 'unpaid';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank' | 'due';
export type ExpensePaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank';
export type ExpenseCategory =
  | 'rent'
  | 'utility'
  | 'salary'
  | 'purchase'
  | 'transport'
  | 'other';

export interface UserProfile {
  ownerId: string;
  shopName: string;
  ownerName: string;
  phone: string;
  address: string;
  invoicePrefix: string;
  invoiceNote: string;
  nextInvoiceSeq: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  unit: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  address: string;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InvoiceItem {
  productId: string;
  name: string;
  unit: string;
  qty: number;
  price: number;
  total: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  date: string; // YYYY-MM-DD
  subtotal: number;
  discount: number;
  total: number;
  paidAmount: number;
  dueAmount: number;
  status: InvoiceStatus;
  paymentMethod: PaymentMethod;
  note: string;
  items: InvoiceItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Expense {
  id: string;
  ownerId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: ExpensePaymentMethod;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const FIELD_LIMITS = {
  shopName: 100,
  ownerName: 80,
  phone: 30,
  address: 200,
  invoicePrefix: 12,
  invoiceNote: 250,
  productName: 120,
  category: 60,
  unit: 30,
  customerName: 100,
  note: 300,
  expenseTitle: 120,
  invoiceItemsMax: 30,
} as const;

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  paid: 'পরিশোধিত',
  partial: 'আংশিক পরিশোধ',
  unpaid: 'বাকি',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'নগদ',
  bkash: 'বিকাশ',
  nagad: 'নগদ ওয়ালেট',
  bank: 'ব্যাংক',
  due: 'সম্পূর্ণ বাকি',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  rent: 'দোকান ভাড়া',
  utility: 'বিদ্যুৎ ও বিল',
  salary: 'কর্মচারী বেতন',
  purchase: 'মাল কেনা',
  transport: 'পরিবহন',
  other: 'অন্যান্য',
};

export const PRODUCT_UNITS = ['পিস', 'কেজি', 'লিটার', 'প্যাকেট', 'বক্স', 'ডজন', 'বস্তা', 'সেট'] as const;

export const PRODUCT_CATEGORIES = [
  'মুদি ও খাদ্যপণ্য',
  'ইলেকট্রনিক্স',
  'কাপড় ও ফ্যাশন',
  'হার্ডওয়্যার',
  'স্টেশনারি',
  'ওষুধ ও স্বাস্থ্য',
  'অন্যান্য',
] as const;
