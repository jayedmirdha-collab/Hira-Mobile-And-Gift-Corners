import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Modal } from './ui/Modal';
import type {
  Expense,
  FinancePeriod,
  PaymentMethod,
  PaymentRecord,
  RepairJob,
  ShopSettings,
} from '../types';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../types';
import {
  computeFinanceSummary,
  formatDisplayDate,
  formatINR,
  normalizeDateStr,
  validateExpenseInput,
  type ValidationErrors,
} from '../utils/shopLogic';

interface FinanceViewProps {
  payments: PaymentRecord[];
  expenses: Expense[];
  repairs: RepairJob[];
  settings: ShopSettings;
  onCreateExpense: (data: {
    title: string;
    category: string;
    amount: number;
    paymentMethod: PaymentMethod;
    note?: string;
    expenseDate: string;
  }) => Promise<void>;
  onRequestDeleteExpense: (expense: Expense) => void;
  onSelectRepair: (repair: RepairJob) => void;
}

const inputCls =
  'w-full min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600';

export function FinanceView({
  payments,
  expenses,
  repairs,
  settings,
  onCreateExpense,
  onRequestDeleteExpense,
  onSelectRepair,
}: FinanceViewProps) {
  const [period, setPeriod] = useState<FinancePeriod>('monthly');
  const [expenseOpen, setExpenseOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [note, setNote] = useState('');
  const [expenseDate, setExpenseDate] = useState(normalizeDateStr());
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [saving, setSaving] = useState(false);

  const sym = settings.currencySymbol || '₹';
  const summary = useMemo(
    () => computeFinanceSummary(payments, expenses, repairs, period),
    [payments, expenses, repairs, period]
  );

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    const errs = validateExpenseInput({ title, category, amount: num, expenseDate });
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      await onCreateExpense({
        title,
        category,
        amount: num,
        paymentMethod: method,
        note,
        expenseDate,
      });
      setTitle('');
      setAmount('');
      setNote('');
      setExpenseDate(normalizeDateStr());
      setErrors({});
      setExpenseOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Income & Expense</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Profit summaries, shop expenses, and pending balance reports
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(['daily', 'weekly', 'monthly'] as FinancePeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  period === p
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setExpenseOpen(true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Record Expense
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">{period} Income</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(summary.income, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.filteredPayments.length} payments
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">{period} Expenses</div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatINR(summary.expense, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.filteredExpenses.length} entries
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">{period} Net Profit</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              summary.profit >= 0 ? 'text-blue-700 dark:text-blue-400' : 'text-red-700 dark:text-red-400'
            }`}
          >
            {formatINR(summary.profit, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Income minus expenses</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Payments</div>
          <div
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              summary.pendingTotal > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {formatINR(summary.pendingTotal, sym)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {summary.pendingRepairs.length} unpaid job cards
          </div>
        </div>
      </div>

      {/* Chart + Expense Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold mb-4">Cash Flow Trend</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.chartSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(val: unknown) => formatINR(Number(val) || 0, sym)}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                  }}
                />
                <Bar dataKey="income" name="Income" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="expense" name="Expense" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold mb-4">Expense Breakdown</h2>
          {summary.expensesByCategory.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No expenses logged in this period.</p>
          ) : (
            <div className="space-y-3">
              {summary.expensesByCategory.map((item) => {
                const pct = summary.expense > 0 ? Math.round((item.amount / summary.expense) * 100) : 0;
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium">{item.category}</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatINR(item.amount, sym)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-blue-700" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pending Payment Report */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold">Pending Payments Report</h2>
        </div>
        {summary.pendingRepairs.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            All active repair balances are settled.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">Job Card</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Paid / Total</th>
                  <th className="py-2.5 px-5 text-right">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.pendingRepairs.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-5 font-mono text-xs whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectRepair(r)}
                        className="text-blue-700 dark:text-blue-400 font-semibold hover:underline"
                      >
                        {r.jobCardNumber}
                      </button>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {r.customerName}{' '}
                      <span className="text-xs text-slate-500 font-mono">· {r.customerMobile}</span>
                    </td>
                    <td className="py-3 px-3 text-xs whitespace-nowrap">{r.status}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap text-slate-500">
                      {formatINR(r.paidAmount, sym)} / {formatINR(r.repairCost, sym)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
                      {formatINR(r.remainingBalance, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Two side-by-side ledgers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold capitalize">{period} Payments Received</h2>
          </div>
          {summary.filteredPayments.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">No payments recorded in this period.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.filteredPayments.map((p) => (
                <div key={p.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{p.customerName}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {p.jobCardNumber} · {p.method} · {formatDisplayDate(p.paymentDate)}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 text-xs shrink-0">
                    +{formatINR(p.amount, sym)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold capitalize">{period} Shop Expenses</h2>
          </div>
          {summary.filteredExpenses.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">No expenses logged in this period.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.filteredExpenses.map((e) => (
                <div key={e.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{e.title}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {e.category} · {e.paymentMethod} · {formatDisplayDate(e.expenseDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums font-semibold text-xs">
                      -{formatINR(e.amount, sym)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteExpense(e)}
                      aria-label={`Delete expense ${e.title}`}
                      className="p-1.5 rounded text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Expense Modal */}
      <Modal
        open={expenseOpen}
        onClose={() => setExpenseOpen(false)}
        title="Record Shop Expense"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddExpense} className="space-y-4" noValidate>
          <div>
            <label htmlFor="exp-title" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Expense Title *
            </label>
            <input
              id="exp-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Shop Electricity Bill"
              className={inputCls}
            />
            {errors.title && <p className="text-xs text-red-600 mt-1">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Category *
              </label>
              <select
                id="exp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Amount ({sym}) *
              </label>
              <input
                id="exp-amount"
                type="number"
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
              {errors.amount && <p className="text-xs text-red-600 mt-1">{errors.amount}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-method" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Payment Mode
              </label>
              <select
                id="exp-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className={inputCls}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-date" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Date *
              </label>
              <input
                id="exp-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-note" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Note (optional)
            </label>
            <input
              id="exp-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setExpenseOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
