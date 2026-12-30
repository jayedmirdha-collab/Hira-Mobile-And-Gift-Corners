import type {
  Customer,
  Expense,
  FinancePeriod,
  InventoryPart,
  PaymentRecord,
  RepairJob,
  RepairStatus,
  ShopSettings,
} from '../types';

export const MOBILE_REGEX = /^[0-9+\-\s()]{6,20}$/;

export function normalizeDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatINR(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(Math.abs(safe));
  return `${safe < 0 ? '-' : ''}${symbol}${formatted}`;
}

export function generateJobCardNumber(dateStr: string, seq: number): string {
  const compactDate = dateStr.replace(/[^0-9]/g, '').slice(0, 8) || normalizeDateStr().replace(/-/g, '');
  const safeSeq = Math.max(1, Math.floor(Number.isFinite(seq) ? seq : 1));
  return `HRS-${compactDate}-${String(safeSeq).padStart(4, '0')}`;
}

export function calculateBalance(repairCost: number, paidAmount: number): number {
  const cost = Math.max(0, Number.isFinite(repairCost) ? repairCost : 0);
  const paid = Math.max(0, Number.isFinite(paidAmount) ? paidAmount : 0);
  const diff = Math.round((cost - paid) * 100) / 100;
  return diff > 0 ? diff : 0;
}

export function safeDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'doc';
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${cleanPrefix}-${ts}-${rand}`;
}

export function isLowStock(part: Pick<InventoryPart, 'quantity' | 'minStockLevel'>): boolean {
  return part.quantity <= part.minStockLevel;
}

export interface DashboardStats {
  totalRepairs: number;
  newRepairs: number;
  repairStarted: number;
  waitingForParts: number;
  repairCompleted: number;
  deliveredPhones: number;
  todayIncome: number;
  pendingPayments: number;
  lowStockCount: number;
  activeCustomers: number;
}

export function computeDashboardStats(
  repairs: RepairJob[],
  payments: PaymentRecord[],
  parts: InventoryPart[],
  customers: Customer[],
  todayStr: string = normalizeDateStr()
): DashboardStats {
  let newRepairs = 0;
  let repairStarted = 0;
  let waitingForParts = 0;
  let repairCompleted = 0;
  let deliveredPhones = 0;
  let pendingPayments = 0;

  for (const r of repairs) {
    if (r.status === 'Received' || r.status === 'Diagnosis') newRepairs++;
    else if (r.status === 'Repair Started') repairStarted++;
    else if (r.status === 'Waiting for Parts') waitingForParts++;
    else if (r.status === 'Repair Completed' || r.status === 'Ready for Delivery') repairCompleted++;
    else if (r.status === 'Delivered') deliveredPhones++;

    if (r.status !== 'Cancelled' && r.remainingBalance > 0) {
      pendingPayments += r.remainingBalance;
    }
  }

  let todayIncome = 0;
  for (const p of payments) {
    if (p.paymentDate.slice(0, 10) === todayStr) {
      todayIncome += p.amount;
    }
  }

  const lowStockCount = parts.filter(isLowStock).length;

  return {
    totalRepairs: repairs.length,
    newRepairs,
    repairStarted,
    waitingForParts,
    repairCompleted,
    deliveredPhones,
    todayIncome: Math.round(todayIncome * 100) / 100,
    pendingPayments: Math.round(pendingPayments * 100) / 100,
    lowStockCount,
    activeCustomers: customers.length,
  };
}

export function filterRepairs(
  repairs: RepairJob[],
  query: string,
  statusFilter: RepairStatus | 'All' = 'All'
): RepairJob[] {
  const q = query.trim().toLowerCase();
  return repairs.filter((r) => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (!q) return true;
    const haystack = [
      r.jobCardNumber,
      r.customerName,
      r.customerMobile,
      r.imei || '',
      r.brand,
      r.model,
      `${r.brand} ${r.model}`,
      r.problemDescription,
      r.status,
      r.technicianName || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function filterCustomers(customers: Customer[], query: string): Customer[] {
  const q = query.trim().toLowerCase();
  if (!q) return customers;
  return customers.filter((c) => {
    const haystack = [c.name, c.mobile, c.email || '', c.address || ''].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

function parseDateLocal(dateStr: string): Date | null {
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return null;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isDateInPeriod(dateStr: string, period: FinancePeriod, todayStr: string): boolean {
  const d = parseDateLocal(dateStr);
  const today = parseDateLocal(todayStr);
  if (!d || !today) return false;

  if (period === 'daily') {
    return dateStr.slice(0, 10) === todayStr.slice(0, 10);
  }
  if (period === 'weekly') {
    const diffDays = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays < 7;
  }
  // monthly: current calendar month & year
  return d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth();
}

export interface FinanceChartPoint {
  label: string;
  income: number;
  expense: number;
  profit: number;
}

export interface FinanceSummary {
  period: FinancePeriod;
  income: number;
  expense: number;
  profit: number;
  pendingTotal: number;
  pendingRepairs: RepairJob[];
  filteredPayments: PaymentRecord[];
  filteredExpenses: Expense[];
  chartSeries: FinanceChartPoint[];
  expensesByCategory: Array<{ category: string; amount: number }>;
}

export function computeFinanceSummary(
  payments: PaymentRecord[],
  expenses: Expense[],
  repairs: RepairJob[],
  period: FinancePeriod,
  todayStr: string = normalizeDateStr()
): FinanceSummary {
  const filteredPayments = payments.filter((p) => isDateInPeriod(p.paymentDate, period, todayStr));
  const filteredExpenses = expenses.filter((e) => isDateInPeriod(e.expenseDate, period, todayStr));

  const income = Math.round(filteredPayments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100;
  const expense = Math.round(filteredExpenses.reduce((sum, e) => sum + e.amount, 0) * 100) / 100;
  const profit = Math.round((income - expense) * 100) / 100;

  const pendingRepairs = repairs.filter((r) => r.status !== 'Cancelled' && r.remainingBalance > 0);
  const pendingTotal =
    Math.round(pendingRepairs.reduce((sum, r) => sum + r.remainingBalance, 0) * 100) / 100;

  // Build 7-day trend chart series (always anchored to todayStr)
  const today = parseDateLocal(todayStr) || new Date();
  const chartSeries: FinanceChartPoint[] = [];
  const daysBack = period === 'monthly' ? 14 : 7;
  for (let i = daysBack - 1; i >= 0; i--) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = normalizeDateStr(dt);
    const dayIncome = payments
      .filter((p) => p.paymentDate.slice(0, 10) === key)
      .reduce((s, p) => s + p.amount, 0);
    const dayExpense = expenses
      .filter((e) => e.expenseDate.slice(0, 10) === key)
      .reduce((s, e) => s + e.amount, 0);
    chartSeries.push({
      label: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      income: Math.round(dayIncome * 100) / 100,
      expense: Math.round(dayExpense * 100) / 100,
      profit: Math.round((dayIncome - dayExpense) * 100) / 100,
    });
  }

  // Expense category breakdown
  const catMap = new Map<string, number>();
  for (const e of filteredExpenses) {
    catMap.set(e.category, (catMap.get(e.category) || 0) + e.amount);
  }
  const expensesByCategory = Array.from(catMap.entries())
    .map(([category, amount]) => ({ category, amount: Math.round(amount * 100) / 100 }))
    .sort((a, b) => b.amount - a.amount);

  return {
    period,
    income,
    expense,
    profit,
    pendingTotal,
    pendingRepairs,
    filteredPayments,
    filteredExpenses,
    chartSeries,
    expensesByCategory,
  };
}

export function getStatusProgressPercent(status: RepairStatus): number {
  switch (status) {
    case 'Received':
      return 14;
    case 'Diagnosis':
      return 28;
    case 'Repair Started':
      return 48;
    case 'Waiting for Parts':
      return 60;
    case 'Repair Completed':
      return 78;
    case 'Ready for Delivery':
      return 90;
    case 'Delivered':
      return 100;
    case 'Cancelled':
      return 0;
  }
}

export function getStatusBadgeClasses(status: RepairStatus): {
  text: string;
  dot: string;
  bar: string;
} {
  switch (status) {
    case 'Received':
      return {
        text: 'text-slate-700 dark:text-slate-300',
        dot: 'bg-slate-400',
        bar: 'bg-slate-500',
      };
    case 'Diagnosis':
      return {
        text: 'text-blue-700 dark:text-blue-400',
        dot: 'bg-blue-500',
        bar: 'bg-blue-600',
      };
    case 'Repair Started':
      return {
        text: 'text-indigo-700 dark:text-indigo-400',
        dot: 'bg-indigo-500',
        bar: 'bg-indigo-600',
      };
    case 'Waiting for Parts':
      return {
        text: 'text-amber-700 dark:text-amber-400',
        dot: 'bg-amber-500',
        bar: 'bg-amber-500',
      };
    case 'Repair Completed':
      return {
        text: 'text-teal-700 dark:text-teal-400',
        dot: 'bg-teal-500',
        bar: 'bg-teal-600',
      };
    case 'Ready for Delivery':
      return {
        text: 'text-emerald-700 dark:text-emerald-400',
        dot: 'bg-emerald-500',
        bar: 'bg-emerald-600',
      };
    case 'Delivered':
      return {
        text: 'text-green-700 dark:text-green-400',
        dot: 'bg-green-600',
        bar: 'bg-green-600',
      };
    case 'Cancelled':
      return {
        text: 'text-red-700 dark:text-red-400',
        dot: 'bg-red-500',
        bar: 'bg-red-600',
      };
  }
}

export interface ValidationErrors {
  [field: string]: string;
}

export function validateRepairInput(input: {
  customerName: string;
  customerMobile: string;
  brand: string;
  model: string;
  imei?: string;
  problemDescription: string;
  repairCost: number;
  advancePayment: number;
  repairDate: string;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.customerName.trim()) errors.customerName = 'Customer name is required.';
  else if (input.customerName.trim().length > 120) errors.customerName = 'Maximum 120 characters.';

  const mobile = input.customerMobile.trim();
  if (!mobile) errors.customerMobile = 'Mobile number is required.';
  else if (!MOBILE_REGEX.test(mobile)) errors.customerMobile = 'Enter a valid mobile number (6–20 digits).';

  if (!input.brand.trim()) errors.brand = 'Phone brand is required.';
  if (!input.model.trim()) errors.model = 'Mobile model is required.';
  if (input.imei && input.imei.trim().length > 32) errors.imei = 'IMEI must be 32 characters or fewer.';
  if (!input.problemDescription.trim()) errors.problemDescription = 'Problem description is required.';

  if (!Number.isFinite(input.repairCost) || input.repairCost < 0) {
    errors.repairCost = 'Repair cost must be 0 or greater.';
  }
  if (!Number.isFinite(input.advancePayment) || input.advancePayment < 0) {
    errors.advancePayment = 'Advance payment must be 0 or greater.';
  } else if (input.advancePayment > input.repairCost) {
    errors.advancePayment = 'Advance payment cannot exceed repair cost.';
  }

  if (!input.repairDate || input.repairDate.length < 8) {
    errors.repairDate = 'Repair date is required.';
  }
  return errors;
}

export function validateCustomerInput(input: {
  name: string;
  mobile: string;
  email?: string;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.name.trim()) errors.name = 'Customer name is required.';
  if (!input.mobile.trim() || !MOBILE_REGEX.test(input.mobile.trim())) {
    errors.mobile = 'Enter a valid mobile number.';
  }
  if (input.email && input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  return errors;
}

export function validatePartInput(input: {
  name: string;
  category: string;
  quantity: number;
  minStockLevel: number;
  purchasePrice: number;
  sellingPrice: number;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.name.trim()) errors.name = 'Part name is required.';
  if (!input.category.trim()) errors.category = 'Category is required.';
  if (!Number.isFinite(input.quantity) || input.quantity < 0) errors.quantity = 'Quantity must be 0 or more.';
  if (!Number.isFinite(input.minStockLevel) || input.minStockLevel < 0) {
    errors.minStockLevel = 'Low stock limit must be 0 or more.';
  }
  if (!Number.isFinite(input.purchasePrice) || input.purchasePrice < 0) {
    errors.purchasePrice = 'Purchase price cannot be negative.';
  }
  if (!Number.isFinite(input.sellingPrice) || input.sellingPrice < 0) {
    errors.sellingPrice = 'Selling price cannot be negative.';
  }
  return errors;
}

export function validateExpenseInput(input: {
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.title.trim()) errors.title = 'Expense title is required.';
  if (!input.category.trim()) errors.category = 'Category is required.';
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.amount = 'Enter an amount greater than 0.';
  }
  if (!input.expenseDate) errors.expenseDate = 'Expense date is required.';
  return errors;
}

export function buildWhatsAppInvoiceUrl(repair: RepairJob, settings: Partial<ShopSettings>): string {
  const shopName = settings.shopName || 'Hira Mobile And Gift Corners';
  const symbol = settings.currencySymbol || '₹';
  const digits = repair.customerMobile.replace(/[^0-9]/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;

  const lines = [
    `*${shopName}*`,
    `Repair Invoice / Job Card`,
    `----------------------`,
    `Job Card: ${repair.jobCardNumber}`,
    `Date: ${formatDisplayDate(repair.repairDate)}`,
    `Customer: ${repair.customerName}`,
    `Device: ${repair.brand} ${repair.model}${repair.color ? ` (${repair.color})` : ''}`,
    ...(repair.imei ? [`IMEI: ${repair.imei}`] : []),
    `Problem: ${repair.problemDescription}`,
    `Status: ${repair.status}`,
    `----------------------`,
    `Total Cost: ${formatINR(repair.repairCost, symbol)}`,
    `Paid / Advance: ${formatINR(repair.paidAmount, symbol)}`,
    `Remaining Balance: ${formatINR(repair.remainingBalance, symbol)}`,
    ...(repair.expectedDeliveryDate
      ? [`Expected Delivery: ${formatDisplayDate(repair.expectedDeliveryDate)}`]
      : []),
    ...(settings.contactNumber ? [`Contact: ${settings.contactNumber}`] : []),
    `----------------------`,
    settings.invoiceFooter || `Thank you for visiting ${shopName}!`,
  ];

  const text = encodeURIComponent(lines.join('\n'));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function clampStr(val: string | undefined | null, maxLen: number): string {
  if (!val) return '';
  return val.trim().slice(0, maxLen);
}
