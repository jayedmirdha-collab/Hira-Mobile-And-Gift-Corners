import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppInvoiceUrl,
  calculateBalance,
  computeDashboardStats,
  computeFinanceSummary,
  filterCustomers,
  filterRepairs,
  formatINR,
  generateJobCardNumber,
  isLowStock,
  validateCustomerInput,
  validateExpenseInput,
  validatePartInput,
  validateRepairInput,
} from './shopLogic';
import type { Customer, Expense, InventoryPart, PaymentRecord, RepairJob } from '../types';

const sampleRepairs: RepairJob[] = [
  {
    id: 'r1',
    ownerId: 'u1',
    jobCardNumber: 'HRS-20261230-0001',
    customerId: 'c1',
    customerName: 'Rahul Sharma',
    customerMobile: '9876543210',
    brand: 'Samsung',
    model: 'Galaxy A54',
    imei: '356789012345678',
    color: 'Black',
    problemDescription: 'Broken display glass',
    repairCost: 4500,
    advancePayment: 1500,
    paidAmount: 1500,
    remainingBalance: 3000,
    repairDate: '2026-12-30',
    status: 'Repair Started',
    statusHistory: [{ status: 'Received', date: '2026-12-30', note: 'Checked in', updatedBy: 'Admin' }],
  },
  {
    id: 'r2',
    ownerId: 'u1',
    jobCardNumber: 'HRS-20261229-0002',
    customerId: 'c2',
    customerName: 'Priya Das',
    customerMobile: '9123456789',
    brand: 'Apple',
    model: 'iPhone 13',
    problemDescription: 'Battery replacement',
    repairCost: 3200,
    advancePayment: 3200,
    paidAmount: 3200,
    remainingBalance: 0,
    repairDate: '2026-12-29',
    status: 'Delivered',
    statusHistory: [{ status: 'Delivered', date: '2026-12-30', note: 'Picked up', updatedBy: 'Admin' }],
  },
  {
    id: 'r3',
    ownerId: 'u1',
    jobCardNumber: 'HRS-20261228-0003',
    customerId: 'c1',
    customerName: 'Rahul Sharma',
    customerMobile: '9876543210',
    brand: 'Xiaomi / Redmi',
    model: 'Note 12',
    problemDescription: 'Charging port fault',
    repairCost: 800,
    advancePayment: 0,
    paidAmount: 0,
    remainingBalance: 800,
    repairDate: '2026-12-28',
    status: 'Waiting for Parts',
    statusHistory: [{ status: 'Received', date: '2026-12-28', note: 'Logged', updatedBy: 'Admin' }],
  },
  {
    id: 'r4',
    ownerId: 'u1',
    jobCardNumber: 'HRS-20261227-0004',
    customerId: 'c2',
    customerName: 'Priya Das',
    customerMobile: '9123456789',
    brand: 'OnePlus',
    model: 'Nord CE 3',
    problemDescription: 'Cancelled quote',
    repairCost: 2000,
    advancePayment: 0,
    paidAmount: 0,
    remainingBalance: 2000,
    repairDate: '2026-12-27',
    status: 'Cancelled',
    statusHistory: [{ status: 'Cancelled', date: '2026-12-27', note: 'User declined', updatedBy: 'Admin' }],
  },
];

const samplePayments: PaymentRecord[] = [
  { id: 'p1', ownerId: 'u1', repairId: 'r1', jobCardNumber: 'HRS-20261230-0001', customerName: 'Rahul Sharma', amount: 1500, method: 'UPI', paymentDate: '2026-12-30' },
  { id: 'p2', ownerId: 'u1', repairId: 'r2', jobCardNumber: 'HRS-20261229-0002', customerName: 'Priya Das', amount: 3200, method: 'Cash', paymentDate: '2026-12-29' },
];

const sampleExpenses: Expense[] = [
  { id: 'e1', ownerId: 'u1', title: 'Display Combo', category: 'Spare Parts Purchase', amount: 1200, paymentMethod: 'UPI', expenseDate: '2026-12-30' },
  { id: 'e2', ownerId: 'u1', title: 'Tea & snacks', category: 'Miscellaneous', amount: 150, paymentMethod: 'Cash', expenseDate: '2026-12-20' },
];

const sampleParts: InventoryPart[] = [
  { id: 'pt1', ownerId: 'u1', name: 'Galaxy A54 AMOLED', category: 'Display & Touch', quantity: 2, minStockLevel: 3, purchasePrice: 2200, sellingPrice: 4500 },
  { id: 'pt2', ownerId: 'u1', name: 'iPhone 13 Battery', category: 'Battery', quantity: 10, minStockLevel: 3, purchasePrice: 900, sellingPrice: 3200 },
];

const sampleCustomers: Customer[] = [
  { id: 'c1', ownerId: 'u1', name: 'Rahul Sharma', mobile: '9876543210' },
  { id: 'c2', ownerId: 'u1', name: 'Priya Das', mobile: '9123456789' },
];

test('generateJobCardNumber produces sequential formatted card numbers', () => {
  assert.equal(generateJobCardNumber('2026-12-30', 1), 'HRS-20261230-0001');
  assert.equal(generateJobCardNumber('2026-12-30', 42), 'HRS-20261230-0042');
  assert.equal(generateJobCardNumber('2026-12-30', 1205), 'HRS-20261230-1205');
});

test('calculateBalance clamps overpayment to zero', () => {
  assert.equal(calculateBalance(4500, 1500), 3000);
  assert.equal(calculateBalance(3200, 3200), 0);
  assert.equal(calculateBalance(1000, 1500), 0);
});

test('formatINR formats Indian comma grouping properly', () => {
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatINR(450), '₹450');
  assert.equal(formatINR(0), '₹0');
});

test('computeDashboardStats excludes cancelled jobs from pending payments', () => {
  const stats = computeDashboardStats(sampleRepairs, samplePayments, sampleParts, sampleCustomers, '2026-12-30');
  assert.equal(stats.totalRepairs, 4);
  assert.equal(stats.repairStarted, 1);
  assert.equal(stats.waitingForParts, 1);
  assert.equal(stats.deliveredPhones, 1);
  assert.equal(stats.todayIncome, 1500);
  assert.equal(stats.pendingPayments, 3800); // 3000 + 800, excludes cancelled 2000
  assert.equal(stats.lowStockCount, 1);
});

test('filterRepairs searches by IMEI, job card, phone model, and status', () => {
  assert.equal(filterRepairs(sampleRepairs, '356789012345678').length, 1);
  assert.equal(filterRepairs(sampleRepairs, 'HRS-20261229').length, 1);
  assert.equal(filterRepairs(sampleRepairs, 'Note 12').length, 1);
  assert.equal(filterRepairs(sampleRepairs, '', 'Waiting for Parts').length, 1);
  assert.equal(filterRepairs(sampleRepairs, 'Rahul', 'Repair Started').length, 1);
});

test('filterCustomers matches name or mobile', () => {
  assert.equal(filterCustomers(sampleCustomers, 'Priya').length, 1);
  assert.equal(filterCustomers(sampleCustomers, '98765').length, 1);
  assert.equal(filterCustomers(sampleCustomers, 'Nobody').length, 0);
});

test('computeFinanceSummary calculates daily, weekly, and monthly profit accurately', () => {
  const daily = computeFinanceSummary(samplePayments, sampleExpenses, sampleRepairs, 'daily', '2026-12-30');
  assert.equal(daily.income, 1500);
  assert.equal(daily.expense, 1200);
  assert.equal(daily.profit, 300);

  const weekly = computeFinanceSummary(samplePayments, sampleExpenses, sampleRepairs, 'weekly', '2026-12-30');
  assert.equal(weekly.income, 4700);
  assert.equal(weekly.expense, 1200);
  assert.equal(weekly.profit, 3500);

  const monthly = computeFinanceSummary(samplePayments, sampleExpenses, sampleRepairs, 'monthly', '2026-12-30');
  assert.equal(monthly.income, 4700);
  assert.equal(monthly.expense, 1350);
  assert.equal(monthly.profit, 3350);
  assert.equal(monthly.pendingTotal, 3800);
});

test('isLowStock detects parts at or below threshold', () => {
  assert.equal(isLowStock(sampleParts[0]), true);
  assert.equal(isLowStock(sampleParts[1]), false);
});

test('validators catch empty or invalid inputs', () => {
  const repErr = validateRepairInput({
    customerName: '',
    customerMobile: '123',
    brand: '',
    model: '',
    problemDescription: '',
    repairCost: 500,
    advancePayment: 700,
    repairDate: '',
  });
  assert.ok(repErr.customerName);
  assert.ok(repErr.customerMobile);
  assert.ok(repErr.brand);
  assert.ok(repErr.model);
  assert.ok(repErr.problemDescription);
  assert.ok(repErr.advancePayment);

  assert.ok(validateCustomerInput({ name: '', mobile: '12' }).name);
  assert.ok(validatePartInput({ name: '', category: '', quantity: -1, minStockLevel: 0, purchasePrice: 0, sellingPrice: 0 }).quantity);
  assert.ok(validateExpenseInput({ title: '', category: 'Misc', amount: 0, expenseDate: '' }).amount);
});

test('buildWhatsAppInvoiceUrl builds valid Indian WhatsApp share URL', () => {
  const url = buildWhatsAppInvoiceUrl(sampleRepairs[0], { shopName: 'Hira Mobile And Gift Corners', currencySymbol: '₹' });
  assert.ok(url.startsWith('https://wa.me/919876543210?text='));
  assert.ok(decodeURIComponent(url).includes('HRS-20261230-0001'));
  assert.ok(decodeURIComponent(url).includes('Hira Mobile And Gift Corners'));
});
