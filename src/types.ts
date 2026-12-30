export const REPAIR_STATUSES = [
  'Received',
  'Diagnosis',
  'Repair Started',
  'Waiting for Parts',
  'Repair Completed',
  'Ready for Delivery',
  'Delivered',
  'Cancelled',
] as const;

export type RepairStatus = (typeof REPAIR_STATUSES)[number];

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const STOCK_LOG_TYPES = ['in', 'out', 'adjustment'] as const;
export type StockLogType = (typeof STOCK_LOG_TYPES)[number];

export const EXPENSE_CATEGORIES = [
  'Spare Parts Purchase',
  'Shop Rent',
  'Electricity & Internet',
  'Staff Salary',
  'Tools & Equipment',
  'Transport & Courier',
  'Marketing & Gifts',
  'Miscellaneous',
] as const;

export const PART_CATEGORIES = [
  'Display & Touch',
  'Battery',
  'Charging Port & Flex',
  'Speaker & Mic',
  'Camera Module',
  'Back Glass & Housing',
  'IC & Motherboard',
  'Tempered Glass & Guard',
  'Accessories',
  'Other',
] as const;

export const POPULAR_BRANDS = [
  'Samsung',
  'Apple',
  'Xiaomi / Redmi',
  'Vivo',
  'Oppo',
  'Realme',
  'OnePlus',
  'Motorola',
  'Nothing',
  'iQOO',
  'Poco',
  'Nokia',
  'Tecno',
  'Infinix',
  'Other',
] as const;

export const DEFAULT_SHOP_LOGO = '/src/assets/images/hira_shop_emblem_1798652696313.jpg';
export const WORKBENCH_HERO_IMAGE = '/src/assets/images/hira_workbench_hero_1798652696987.jpg';

export interface StatusHistoryEntry {
  status: RepairStatus;
  date: string;
  note: string;
  updatedBy: string;
}

export interface ShopSettings {
  id: string;
  ownerId: string;
  shopName: string;
  tagline?: string;
  address: string;
  contactNumber: string;
  email?: string;
  gstNumber?: string;
  logoUrl?: string;
  currency: 'INR';
  currencySymbol: string;
  invoiceTerms?: string;
  invoiceFooter?: string;
  warrantyDays: number;
  nextJobSeq: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  mobile: string;
  email?: string;
  address?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RepairJob {
  id: string;
  ownerId: string;
  jobCardNumber: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  brand: string;
  model: string;
  imei?: string;
  color?: string;
  problemDescription: string;
  accessoriesReceived?: string;
  repairCost: number;
  advancePayment: number;
  paidAmount: number;
  remainingBalance: number;
  repairDate: string;
  expectedDeliveryDate?: string;
  technicianName?: string;
  status: RepairStatus;
  statusHistory: StatusHistoryEntry[];
  partsUsed?: string;
  warrantyNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  repairId: string;
  jobCardNumber: string;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  note?: string;
  paymentDate: string;
  createdAt?: unknown;
}

export interface InventoryPart {
  id: string;
  ownerId: string;
  name: string;
  sku?: string;
  category: string;
  compatibleModels?: string;
  quantity: number;
  minStockLevel: number;
  purchasePrice: number;
  sellingPrice: number;
  supplier?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StockLog {
  id: string;
  ownerId: string;
  partId: string;
  partName: string;
  type: StockLogType;
  quantityChange: number;
  previousQty: number;
  newQty: number;
  reason?: string;
  logDate: string;
  createdAt?: unknown;
}

export interface Expense {
  id: string;
  ownerId: string;
  title: string;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  note?: string;
  expenseDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BackupLog {
  id: string;
  ownerId: string;
  label: string;
  repairCount: number;
  customerCount: number;
  partCount: number;
  expenseCount: number;
  paymentCount: number;
  backupDate: string;
  createdAt?: unknown;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  shopName: string;
  settings: Partial<ShopSettings>;
  customers: Array<Omit<Customer, 'createdAt' | 'updatedAt'>>;
  repairs: Array<Omit<RepairJob, 'createdAt' | 'updatedAt'>>;
  payments: Array<Omit<PaymentRecord, 'createdAt'>>;
  inventory: Array<Omit<InventoryPart, 'createdAt' | 'updatedAt'>>;
  stockLogs: Array<Omit<StockLog, 'createdAt'>>;
  expenses: Array<Omit<Expense, 'createdAt' | 'updatedAt'>>;
}

export type AppTab =
  | 'dashboard'
  | 'repairs'
  | 'customers'
  | 'inventory'
  | 'finance'
  | 'settings';

export type FinancePeriod = 'daily' | 'weekly' | 'monthly';

export const DEFAULT_SETTINGS: Omit<ShopSettings, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
  shopName: 'Hira Mobile And Gift Corners',
  tagline: 'Hira Repairing Shop · Expert Mobile Service & Spare Parts',
  address: 'Main Market Road, Near Bus Stand',
  contactNumber: '+91 98765 43210',
  email: 'jayedmirdha@gmail.com',
  gstNumber: '',
  logoUrl: DEFAULT_SHOP_LOGO,
  currency: 'INR',
  currencySymbol: '₹',
  invoiceTerms:
    '1. Goods once repaired are tested at delivery.\n2. Warranty covers replaced spare parts only — no warranty on physical or liquid damage.\n3. Please collect your device within 30 days of completion notice.',
  invoiceFooter: 'Thank you for choosing Hira Mobile And Gift Corners!',
  warrantyDays: 30,
  nextJobSeq: 1,
};
