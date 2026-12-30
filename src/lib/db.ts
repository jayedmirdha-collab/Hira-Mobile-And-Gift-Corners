import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  BackupLog,
  BackupPayload,
  Customer,
  Expense,
  InventoryPart,
  PaymentMethod,
  PaymentRecord,
  RepairJob,
  RepairStatus,
  ShopSettings,
  StatusHistoryEntry,
  StockLog,
  StockLogType,
} from '../types';
import { DEFAULT_SETTINGS } from '../types';
import {
  calculateBalance,
  clampStr,
  generateJobCardNumber,
  normalizeDateStr,
  safeDocId,
} from '../utils/shopLogic';

export interface ShopDataBundle {
  settings: ShopSettings;
  customers: Customer[];
  repairs: RepairJob[];
  payments: PaymentRecord[];
  inventory: InventoryPart[];
  stockLogs: StockLog[];
  expenses: Expense[];
  backups: BackupLog[];
}

function sortByDateDesc<T extends Record<string, unknown>>(arr: T[], dateKey: keyof T): T[] {
  return [...arr].sort((a, b) => {
    const da = String(a[dateKey] || '');
    const dbVal = String(b[dateKey] || '');
    return dbVal.localeCompare(da);
  });
}

export async function ensureAndGetSettings(uid: string, userEmail?: string | null): Promise<ShopSettings> {
  const path = `settings/${uid}`;
  const ref = doc(db, 'settings', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<ShopSettings, 'id'>) };
    }
    const payload = {
      ownerId: uid,
      shopName: DEFAULT_SETTINGS.shopName,
      tagline: DEFAULT_SETTINGS.tagline || '',
      address: DEFAULT_SETTINGS.address,
      contactNumber: DEFAULT_SETTINGS.contactNumber,
      email: clampStr(userEmail || DEFAULT_SETTINGS.email || '', 160),
      gstNumber: '',
      logoUrl: DEFAULT_SETTINGS.logoUrl || '',
      currency: 'INR' as const,
      currencySymbol: '₹',
      invoiceTerms: DEFAULT_SETTINGS.invoiceTerms || '',
      invoiceFooter: DEFAULT_SETTINGS.invoiceFooter || '',
      warrantyDays: DEFAULT_SETTINGS.warrantyDays,
      nextJobSeq: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: uid,
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateShopSettings(
  uid: string,
  updates: Partial<
    Pick<
      ShopSettings,
      | 'shopName'
      | 'tagline'
      | 'address'
      | 'contactNumber'
      | 'email'
      | 'gstNumber'
      | 'logoUrl'
      | 'invoiceTerms'
      | 'invoiceFooter'
      | 'warrantyDays'
      | 'nextJobSeq'
    >
  >
): Promise<void> {
  const path = `settings/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.shopName !== undefined) clean.shopName = clampStr(updates.shopName, 120) || 'Hira Mobile And Gift Corners';
    if (updates.tagline !== undefined) clean.tagline = clampStr(updates.tagline, 160);
    if (updates.address !== undefined) clean.address = clampStr(updates.address, 300);
    if (updates.contactNumber !== undefined) clean.contactNumber = clampStr(updates.contactNumber, 30);
    if (updates.email !== undefined) clean.email = clampStr(updates.email, 160);
    if (updates.gstNumber !== undefined) clean.gstNumber = clampStr(updates.gstNumber, 40);
    if (updates.logoUrl !== undefined) clean.logoUrl = clampStr(updates.logoUrl, 120000);
    if (updates.invoiceTerms !== undefined) clean.invoiceTerms = clampStr(updates.invoiceTerms, 800);
    if (updates.invoiceFooter !== undefined) clean.invoiceFooter = clampStr(updates.invoiceFooter, 240);
    if (updates.warrantyDays !== undefined) clean.warrantyDays = Math.max(0, Math.min(3650, Math.round(updates.warrantyDays)));
    if (updates.nextJobSeq !== undefined) clean.nextJobSeq = Math.max(1, Math.round(updates.nextJobSeq));
    await updateDoc(doc(db, 'settings', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllShopData(uid: string, userEmail?: string | null): Promise<ShopDataBundle> {
  const settings = await ensureAndGetSettings(uid, userEmail);

  async function listCol<T>(name: string, maxItems = 300): Promise<T[]> {
    try {
      const q = query(collection(db, name), where('ownerId', '==', uid), limit(maxItems));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, name);
    }
  }

  const [customers, repairs, payments, inventory, stockLogs, expenses, backups] = await Promise.all([
    listCol<Customer>('customers', 500),
    listCol<RepairJob>('repairs', 500),
    listCol<PaymentRecord>('payments', 500),
    listCol<InventoryPart>('inventory', 500),
    listCol<StockLog>('stockLogs', 300),
    listCol<Expense>('expenses', 500),
    listCol<BackupLog>('backups', 50),
  ]);

  return {
    settings,
    customers: customers.sort((a, b) => a.name.localeCompare(b.name)),
    repairs: sortByDateDesc(repairs as unknown as Array<Record<string, unknown>>, 'repairDate') as unknown as RepairJob[],
    payments: sortByDateDesc(payments as unknown as Array<Record<string, unknown>>, 'paymentDate') as unknown as PaymentRecord[],
    inventory: inventory.sort((a, b) => a.name.localeCompare(b.name)),
    stockLogs: sortByDateDesc(stockLogs as unknown as Array<Record<string, unknown>>, 'logDate') as unknown as StockLog[],
    expenses: sortByDateDesc(expenses as unknown as Array<Record<string, unknown>>, 'expenseDate') as unknown as Expense[],
    backups: sortByDateDesc(backups as unknown as Array<Record<string, unknown>>, 'backupDate') as unknown as BackupLog[],
  };
}

// ------------------------------------------------------------------
// Customers
// ------------------------------------------------------------------
export async function createCustomer(
  uid: string,
  data: { name: string; mobile: string; email?: string; address?: string; notes?: string }
): Promise<Customer> {
  const id = safeDocId('cust');
  const path = `customers/${id}`;
  const payload = {
    ownerId: uid,
    name: clampStr(data.name, 120),
    mobile: clampStr(data.mobile, 20),
    email: clampStr(data.email, 160),
    address: clampStr(data.address, 300),
    notes: clampStr(data.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'customers', id), payload);
    return {
      id,
      ownerId: uid,
      name: payload.name,
      mobile: payload.mobile,
      email: payload.email,
      address: payload.address,
      notes: payload.notes,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomer(
  id: string,
  data: { name: string; mobile: string; email?: string; address?: string; notes?: string }
): Promise<void> {
  const path = `customers/${id}`;
  try {
    await updateDoc(doc(db, 'customers', id), {
      name: clampStr(data.name, 120),
      mobile: clampStr(data.mobile, 20),
      email: clampStr(data.email, 160),
      address: clampStr(data.address, 300),
      notes: clampStr(data.notes, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomer(id: string): Promise<void> {
  const path = `customers/${id}`;
  try {
    await deleteDoc(doc(db, 'customers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Repairs
// ------------------------------------------------------------------
export interface CreateRepairParams {
  customerId?: string;
  customerName: string;
  customerMobile: string;
  customerAddress?: string;
  brand: string;
  model: string;
  imei?: string;
  color?: string;
  problemDescription: string;
  accessoriesReceived?: string;
  repairCost: number;
  advancePayment: number;
  paymentMethod?: PaymentMethod;
  repairDate: string;
  expectedDeliveryDate?: string;
  technicianName?: string;
  partsUsed?: string;
  warrantyNote?: string;
  currentSeq: number;
  updatedBy: string;
}

export async function createRepairJob(uid: string, params: CreateRepairParams): Promise<{
  repair: RepairJob;
  customerCreated?: Customer;
  paymentCreated?: PaymentRecord;
  nextSeq: number;
}> {
  let customerId = params.customerId || '';
  let customerCreated: Customer | undefined;

  // Enforce Firestore referential exists() check: customer must exist BEFORE repair write
  if (!customerId) {
    customerCreated = await createCustomer(uid, {
      name: params.customerName,
      mobile: params.customerMobile,
      address: params.customerAddress || '',
    });
    customerId = customerCreated.id;
  }

  const repairId = safeDocId('rep');
  const jobCardNumber = generateJobCardNumber(params.repairDate, params.currentSeq);
  const repairCost = Math.max(0, Math.round(params.repairCost * 100) / 100);
  const advancePayment = Math.max(0, Math.min(repairCost, Math.round(params.advancePayment * 100) / 100));
  const remainingBalance = calculateBalance(repairCost, advancePayment);

  const initialHistory: StatusHistoryEntry[] = [
    {
      status: 'Received',
      date: params.repairDate,
      note: 'Job card created and device checked in.',
      updatedBy: clampStr(params.updatedBy, 120) || 'Admin',
    },
  ];

  const payload = {
    ownerId: uid,
    jobCardNumber,
    customerId,
    customerName: clampStr(params.customerName, 120),
    customerMobile: clampStr(params.customerMobile, 20),
    brand: clampStr(params.brand, 80),
    model: clampStr(params.model, 100),
    imei: clampStr(params.imei, 32),
    color: clampStr(params.color, 60),
    problemDescription: clampStr(params.problemDescription, 1000),
    accessoriesReceived: clampStr(params.accessoriesReceived, 300),
    repairCost,
    advancePayment,
    paidAmount: advancePayment,
    remainingBalance,
    repairDate: clampStr(params.repairDate, 20),
    expectedDeliveryDate: clampStr(params.expectedDeliveryDate, 20),
    technicianName: clampStr(params.technicianName, 100),
    status: 'Received' as RepairStatus,
    statusHistory: initialHistory,
    partsUsed: clampStr(params.partsUsed, 400),
    warrantyNote: clampStr(params.warrantyNote, 240),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'repairs', repairId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `repairs/${repairId}`);
  }

  // Increment job sequence
  const nextSeq = params.currentSeq + 1;
  await updateShopSettings(uid, { nextJobSeq: nextSeq });

  // If advance payment > 0, record payment ledger entry (AFTER repair exists)
  let paymentCreated: PaymentRecord | undefined;
  if (advancePayment > 0) {
    paymentCreated = await createPaymentRecord(uid, {
      repairId,
      jobCardNumber,
      customerName: payload.customerName,
      amount: advancePayment,
      method: params.paymentMethod || 'Cash',
      note: 'Advance payment on booking',
      paymentDate: params.repairDate,
    });
  }

  return {
    repair: {
      id: repairId,
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    customerCreated,
    paymentCreated,
    nextSeq,
  };
}

export async function updateRepairStatus(
  repair: RepairJob,
  newStatus: RepairStatus,
  note: string,
  updatedBy: string
): Promise<StatusHistoryEntry[]> {
  const path = `repairs/${repair.id}`;
  const entry: StatusHistoryEntry = {
    status: newStatus,
    date: normalizeDateStr(),
    note: clampStr(note, 300) || `Status updated to ${newStatus}.`,
    updatedBy: clampStr(updatedBy, 120) || 'Admin',
  };
  // Keep statusHistory strictly <= 25 entries to obey Firestore rules
  const nextHistory = [entry, ...(repair.statusHistory || [])].slice(0, 25);
  try {
    await updateDoc(doc(db, 'repairs', repair.id), {
      status: newStatus,
      statusHistory: nextHistory,
      updatedAt: serverTimestamp(),
    });
    return nextHistory;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRepairDetails(
  id: string,
  data: {
    customerName: string;
    customerMobile: string;
    brand: string;
    model: string;
    imei?: string;
    color?: string;
    problemDescription: string;
    accessoriesReceived?: string;
    repairCost: number;
    paidAmount: number;
    expectedDeliveryDate?: string;
    technicianName?: string;
    partsUsed?: string;
    warrantyNote?: string;
  }
): Promise<void> {
  const path = `repairs/${id}`;
  const repairCost = Math.max(0, Math.round(data.repairCost * 100) / 100);
  const paidAmount = Math.max(0, Math.round(data.paidAmount * 100) / 100);
  const remainingBalance = calculateBalance(repairCost, paidAmount);
  try {
    await updateDoc(doc(db, 'repairs', id), {
      customerName: clampStr(data.customerName, 120),
      customerMobile: clampStr(data.customerMobile, 20),
      brand: clampStr(data.brand, 80),
      model: clampStr(data.model, 100),
      imei: clampStr(data.imei, 32),
      color: clampStr(data.color, 60),
      problemDescription: clampStr(data.problemDescription, 1000),
      accessoriesReceived: clampStr(data.accessoriesReceived, 300),
      repairCost,
      paidAmount,
      remainingBalance,
      expectedDeliveryDate: clampStr(data.expectedDeliveryDate, 20),
      technicianName: clampStr(data.technicianName, 100),
      partsUsed: clampStr(data.partsUsed, 400),
      warrantyNote: clampStr(data.warrantyNote, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRepairJob(id: string): Promise<void> {
  const path = `repairs/${id}`;
  try {
    await deleteDoc(doc(db, 'repairs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Payments
// ------------------------------------------------------------------
export async function createPaymentRecord(
  uid: string,
  params: {
    repairId: string;
    jobCardNumber: string;
    customerName: string;
    amount: number;
    method: PaymentMethod;
    note?: string;
    paymentDate: string;
  }
): Promise<PaymentRecord> {
  const id = safeDocId('pay');
  const path = `payments/${id}`;
  const amount = Math.round(params.amount * 100) / 100;
  const payload = {
    ownerId: uid,
    repairId: params.repairId,
    jobCardNumber: clampStr(params.jobCardNumber, 40),
    customerName: clampStr(params.customerName, 120),
    amount,
    method: params.method,
    note: clampStr(params.note, 240),
    paymentDate: clampStr(params.paymentDate, 20),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'payments', id), payload);
    return { id, ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function collectRepairPayment(
  uid: string,
  repair: RepairJob,
  amount: number,
  method: PaymentMethod,
  note: string,
  paymentDate: string
): Promise<{ payment: PaymentRecord; newPaidAmount: number; newBalance: number }> {
  const cleanAmount = Math.round(amount * 100) / 100;
  const payment = await createPaymentRecord(uid, {
    repairId: repair.id,
    jobCardNumber: repair.jobCardNumber,
    customerName: repair.customerName,
    amount: cleanAmount,
    method,
    note: note || 'Balance payment',
    paymentDate,
  });

  const newPaidAmount = Math.round((repair.paidAmount + cleanAmount) * 100) / 100;
  const newBalance = calculateBalance(repair.repairCost, newPaidAmount);

  try {
    await updateDoc(doc(db, 'repairs', repair.id), {
      paidAmount: newPaidAmount,
      remainingBalance: newBalance,
      updatedAt: serverTimestamp(),
    });
    return { payment, newPaidAmount, newBalance };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `repairs/${repair.id}`);
  }
}

// ------------------------------------------------------------------
// Inventory & Stock Logs
// ------------------------------------------------------------------
export async function createInventoryPart(
  uid: string,
  data: Omit<InventoryPart, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<{ part: InventoryPart; log?: StockLog }> {
  const id = safeDocId('part');
  const path = `inventory/${id}`;
  const payload = {
    ownerId: uid,
    name: clampStr(data.name, 140),
    sku: clampStr(data.sku, 60),
    category: clampStr(data.category, 80),
    compatibleModels: clampStr(data.compatibleModels, 240),
    quantity: Math.max(0, Math.round(data.quantity)),
    minStockLevel: Math.max(0, Math.round(data.minStockLevel)),
    purchasePrice: Math.max(0, Math.round(data.purchasePrice * 100) / 100),
    sellingPrice: Math.max(0, Math.round(data.sellingPrice * 100) / 100),
    supplier: clampStr(data.supplier, 120),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'inventory', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  let log: StockLog | undefined;
  if (payload.quantity > 0) {
    log = await createStockLog(uid, {
      partId: id,
      partName: payload.name,
      type: 'in',
      quantityChange: payload.quantity,
      previousQty: 0,
      newQty: payload.quantity,
      reason: 'Initial stock entry',
      logDate: normalizeDateStr(),
    });
  }

  return { part: { id, ...payload }, log };
}

export async function updateInventoryPart(
  id: string,
  data: Partial<Omit<InventoryPart, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `inventory/${id}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (data.name !== undefined) clean.name = clampStr(data.name, 140);
  if (data.sku !== undefined) clean.sku = clampStr(data.sku, 60);
  if (data.category !== undefined) clean.category = clampStr(data.category, 80);
  if (data.compatibleModels !== undefined) clean.compatibleModels = clampStr(data.compatibleModels, 240);
  if (data.quantity !== undefined) clean.quantity = Math.max(0, Math.round(data.quantity));
  if (data.minStockLevel !== undefined) clean.minStockLevel = Math.max(0, Math.round(data.minStockLevel));
  if (data.purchasePrice !== undefined) clean.purchasePrice = Math.max(0, Math.round(data.purchasePrice * 100) / 100);
  if (data.sellingPrice !== undefined) clean.sellingPrice = Math.max(0, Math.round(data.sellingPrice * 100) / 100);
  if (data.supplier !== undefined) clean.supplier = clampStr(data.supplier, 120);
  try {
    await updateDoc(doc(db, 'inventory', id), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryPart(id: string): Promise<void> {
  const path = `inventory/${id}`;
  try {
    await deleteDoc(doc(db, 'inventory', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createStockLog(
  uid: string,
  data: {
    partId: string;
    partName: string;
    type: StockLogType;
    quantityChange: number;
    previousQty: number;
    newQty: number;
    reason?: string;
    logDate: string;
  }
): Promise<StockLog> {
  const id = safeDocId('slog');
  const path = `stockLogs/${id}`;
  const payload = {
    ownerId: uid,
    partId: data.partId,
    partName: clampStr(data.partName, 140),
    type: data.type,
    quantityChange: Math.round(data.quantityChange),
    previousQty: Math.max(0, Math.round(data.previousQty)),
    newQty: Math.max(0, Math.round(data.newQty)),
    reason: clampStr(data.reason, 240),
    logDate: clampStr(data.logDate, 20),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'stockLogs', id), payload);
    return { id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adjustPartStock(
  uid: string,
  part: InventoryPart,
  type: StockLogType,
  qtyInput: number,
  reason: string
): Promise<{ newQty: number; log: StockLog }> {
  const prev = part.quantity;
  let newQty = prev;
  let change = 0;

  if (type === 'in') {
    change = Math.max(0, Math.round(qtyInput));
    newQty = prev + change;
  } else if (type === 'out') {
    const out = Math.max(0, Math.round(qtyInput));
    newQty = Math.max(0, prev - out);
    change = newQty - prev;
  } else {
    newQty = Math.max(0, Math.round(qtyInput));
    change = newQty - prev;
  }

  try {
    await updateDoc(doc(db, 'inventory', part.id), {
      quantity: newQty,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inventory/${part.id}`);
  }

  const log = await createStockLog(uid, {
    partId: part.id,
    partName: part.name,
    type,
    quantityChange: change,
    previousQty: prev,
    newQty,
    reason: reason || (type === 'in' ? 'Stock added' : type === 'out' ? 'Used in repair' : 'Manual audit'),
    logDate: normalizeDateStr(),
  });

  return { newQty, log };
}

// ------------------------------------------------------------------
// Expenses
// ------------------------------------------------------------------
export async function createExpense(
  uid: string,
  data: {
    title: string;
    category: string;
    amount: number;
    paymentMethod: PaymentMethod;
    note?: string;
    expenseDate: string;
  }
): Promise<Expense> {
  const id = safeDocId('exp');
  const path = `expenses/${id}`;
  const payload = {
    ownerId: uid,
    title: clampStr(data.title, 140),
    category: clampStr(data.category, 80),
    amount: Math.round(data.amount * 100) / 100,
    paymentMethod: data.paymentMethod,
    note: clampStr(data.note, 300),
    expenseDate: clampStr(data.expenseDate, 20),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'expenses', id), payload);
    return { id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteExpense(id: string): Promise<void> {
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Backups & Restore
// ------------------------------------------------------------------
export async function recordBackupLog(
  uid: string,
  label: string,
  counts: {
    repairCount: number;
    customerCount: number;
    partCount: number;
    expenseCount: number;
    paymentCount: number;
  }
): Promise<BackupLog> {
  const id = safeDocId('bkp');
  const path = `backups/${id}`;
  const payload = {
    ownerId: uid,
    label: clampStr(label, 140),
    repairCount: counts.repairCount,
    customerCount: counts.customerCount,
    partCount: counts.partCount,
    expenseCount: counts.expenseCount,
    paymentCount: counts.paymentCount,
    backupDate: new Date().toISOString().slice(0, 19).replace('T', ' '),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'backups', id), payload);
    return { id, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function buildBackupPayload(bundle: ShopDataBundle): BackupPayload {
  const stripMeta = <T extends Record<string, unknown>>(obj: T) => {
    const copy = { ...obj };
    delete copy.createdAt;
    delete copy.updatedAt;
    return copy;
  };
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    shopName: bundle.settings.shopName,
    settings: stripMeta(bundle.settings as unknown as Record<string, unknown>) as Partial<ShopSettings>,
    customers: bundle.customers.map((c) => stripMeta(c as unknown as Record<string, unknown>) as Omit<Customer, 'createdAt' | 'updatedAt'>),
    repairs: bundle.repairs.map((r) => stripMeta(r as unknown as Record<string, unknown>) as Omit<RepairJob, 'createdAt' | 'updatedAt'>),
    payments: bundle.payments.map((p) => stripMeta(p as unknown as Record<string, unknown>) as Omit<PaymentRecord, 'createdAt'>),
    inventory: bundle.inventory.map((i) => stripMeta(i as unknown as Record<string, unknown>) as Omit<InventoryPart, 'createdAt' | 'updatedAt'>),
    stockLogs: bundle.stockLogs.map((l) => stripMeta(l as unknown as Record<string, unknown>) as Omit<StockLog, 'createdAt'>),
    expenses: bundle.expenses.map((e) => stripMeta(e as unknown as Record<string, unknown>) as Omit<Expense, 'createdAt' | 'updatedAt'>),
  };
}

export async function restoreFromBackupPayload(uid: string, payload: BackupPayload): Promise<void> {
  // Restore strictly scoped to authenticated ownerId, in referential order
  for (const c of payload.customers || []) {
    if (!c.id || !c.name || !c.mobile) continue;
    await setDoc(doc(db, 'customers', c.id), {
      ownerId: uid,
      name: clampStr(c.name, 120),
      mobile: clampStr(c.mobile, 20),
      email: clampStr(c.email, 160),
      address: clampStr(c.address, 300),
      notes: clampStr(c.notes, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const r of payload.repairs || []) {
    if (!r.id || !r.customerId || !r.jobCardNumber) continue;
    await setDoc(doc(db, 'repairs', r.id), {
      ownerId: uid,
      jobCardNumber: clampStr(r.jobCardNumber, 40),
      customerId: r.customerId,
      customerName: clampStr(r.customerName, 120),
      customerMobile: clampStr(r.customerMobile, 20),
      brand: clampStr(r.brand, 80),
      model: clampStr(r.model, 100),
      imei: clampStr(r.imei, 32),
      color: clampStr(r.color, 60),
      problemDescription: clampStr(r.problemDescription, 1000),
      accessoriesReceived: clampStr(r.accessoriesReceived, 300),
      repairCost: Math.max(0, Number(r.repairCost) || 0),
      advancePayment: Math.max(0, Number(r.advancePayment) || 0),
      paidAmount: Math.max(0, Number(r.paidAmount) || 0),
      remainingBalance: Math.max(0, Number(r.remainingBalance) || 0),
      repairDate: clampStr(r.repairDate, 20) || normalizeDateStr(),
      expectedDeliveryDate: clampStr(r.expectedDeliveryDate, 20),
      technicianName: clampStr(r.technicianName, 100),
      status: r.status || 'Received',
      statusHistory: (r.statusHistory || []).slice(0, 25),
      partsUsed: clampStr(r.partsUsed, 400),
      warrantyNote: clampStr(r.warrantyNote, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const p of payload.payments || []) {
    if (!p.id || !p.repairId || !(Number(p.amount) > 0)) continue;
    await setDoc(doc(db, 'payments', p.id), {
      ownerId: uid,
      repairId: p.repairId,
      jobCardNumber: clampStr(p.jobCardNumber, 40),
      customerName: clampStr(p.customerName, 120),
      amount: Number(p.amount),
      method: p.method || 'Cash',
      note: clampStr(p.note, 240),
      paymentDate: clampStr(p.paymentDate, 20) || normalizeDateStr(),
      createdAt: serverTimestamp(),
    });
  }
  for (const i of payload.inventory || []) {
    if (!i.id || !i.name) continue;
    await setDoc(doc(db, 'inventory', i.id), {
      ownerId: uid,
      name: clampStr(i.name, 140),
      sku: clampStr(i.sku, 60),
      category: clampStr(i.category, 80) || 'Other',
      compatibleModels: clampStr(i.compatibleModels, 240),
      quantity: Math.max(0, Math.round(Number(i.quantity) || 0)),
      minStockLevel: Math.max(0, Math.round(Number(i.minStockLevel) || 2)),
      purchasePrice: Math.max(0, Number(i.purchasePrice) || 0),
      sellingPrice: Math.max(0, Number(i.sellingPrice) || 0),
      supplier: clampStr(i.supplier, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const e of payload.expenses || []) {
    if (!e.id || !e.title || !(Number(e.amount) > 0)) continue;
    await setDoc(doc(db, 'expenses', e.id), {
      ownerId: uid,
      title: clampStr(e.title, 140),
      category: clampStr(e.category, 80) || 'Miscellaneous',
      amount: Number(e.amount),
      paymentMethod: e.paymentMethod || 'Cash',
      note: clampStr(e.note, 300),
      expenseDate: clampStr(e.expenseDate, 20) || normalizeDateStr(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function loadSampleShopData(uid: string, currentSeq: number, userLabel: string): Promise<void> {
  const today = normalizeDateStr();
  const c1 = await createCustomer(uid, {
    name: 'Arjun Verma',
    mobile: '9876543210',
    address: 'Station Road, Shop 12',
    notes: 'Regular customer',
  });
  const c2 = await createCustomer(uid, {
    name: 'Meena Kumari',
    mobile: '9812345678',
    address: 'Civil Lines',
  });
  const c3 = await createCustomer(uid, {
    name: 'Sohail Khan',
    mobile: '9755512345',
    address: 'Gandhi Chowk',
  });

  await createRepairJob(uid, {
    customerId: c1.id,
    customerName: c1.name,
    customerMobile: c1.mobile,
    brand: 'Samsung',
    model: 'Galaxy A54 5G',
    imei: '356842109432187',
    color: 'Awesome Graphite',
    problemDescription: 'Cracked AMOLED screen and flickering touch panel.',
    accessoriesReceived: 'SIM tray, back cover',
    repairCost: 4800,
    advancePayment: 2000,
    paymentMethod: 'UPI',
    repairDate: today,
    expectedDeliveryDate: today,
    technicianName: 'Jayed',
    currentSeq,
    updatedBy: userLabel,
  });

  await createRepairJob(uid, {
    customerId: c2.id,
    customerName: c2.name,
    customerMobile: c2.mobile,
    brand: 'Xiaomi / Redmi',
    model: 'Redmi Note 12 Pro',
    color: 'Frosted Blue',
    problemDescription: 'Battery draining quickly and charging port loose.',
    accessoriesReceived: 'Phone only',
    repairCost: 1950,
    advancePayment: 500,
    paymentMethod: 'Cash',
    repairDate: today,
    technicianName: 'Jayed',
    currentSeq: currentSeq + 1,
    updatedBy: userLabel,
  });

  await createInventoryPart(uid, {
    name: 'Samsung A54 Original AMOLED Folder',
    sku: 'SAM-A54-DSP',
    category: 'Display & Touch',
    compatibleModels: 'Galaxy A54 5G',
    quantity: 2,
    minStockLevel: 3,
    purchasePrice: 2800,
    sellingPrice: 4800,
    supplier: 'City Mobile Parts',
  });
  await createInventoryPart(uid, {
    name: 'Redmi Note 12 Pro Battery 5000mAh',
    sku: 'RED-N12P-BAT',
    category: 'Battery',
    compatibleModels: 'Redmi Note 12 Pro / 12 Pro+',
    quantity: 6,
    minStockLevel: 3,
    purchasePrice: 620,
    sellingPrice: 1350,
    supplier: 'Metro Spare Hub',
  });
  await createInventoryPart(uid, {
    name: 'Type-C Charging Sub-Board (Universal Vivo)',
    sku: 'VIV-TC-CHG',
    category: 'Charging Port & Flex',
    compatibleModels: 'Vivo Y21 / Y33s',
    quantity: 1,
    minStockLevel: 4,
    purchasePrice: 140,
    sellingPrice: 450,
    supplier: 'City Mobile Parts',
  });

  await createExpense(uid, {
    title: 'Shop Electricity Bill',
    category: 'Electricity & Internet',
    amount: 1450,
    paymentMethod: 'UPI',
    note: 'Monthly workshop meter',
    expenseDate: today,
  });

  void c3;
}
