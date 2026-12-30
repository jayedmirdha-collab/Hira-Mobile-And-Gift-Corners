import {
  AlertTriangle,
  ArrowRight,
  Plus,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppTab,
  Customer,
  Expense,
  InventoryPart,
  PaymentRecord,
  RepairJob,
  RepairStatus,
  ShopSettings,
} from '../types';
import {
  computeDashboardStats,
  computeFinanceSummary,
  formatDisplayDate,
  formatINR,
  getStatusBadgeClasses,
  isLowStock,
} from '../utils/shopLogic';

interface DashboardViewProps {
  repairs: RepairJob[];
  payments: PaymentRecord[];
  expenses: Expense[];
  parts: InventoryPart[];
  customers: Customer[];
  settings: ShopSettings;
  onNewRepair: () => void;
  onSelectRepair: (repair: RepairJob) => void;
  onOpenTab: (tab: AppTab, statusPreset?: RepairStatus | 'All') => void;
  onLoadSampleData: () => Promise<void>;
  loadingSample: boolean;
}

export function DashboardView({
  repairs,
  payments,
  expenses,
  parts,
  customers,
  settings,
  onNewRepair,
  onSelectRepair,
  onOpenTab,
  onLoadSampleData,
  loadingSample,
}: DashboardViewProps) {
  const sym = settings.currencySymbol || '₹';
  const stats = computeDashboardStats(repairs, payments, parts, customers);
  const finance = computeFinanceSummary(payments, expenses, repairs, 'weekly');
  const lowStockParts = parts.filter(isLowStock).slice(0, 5);
  const recentRepairs = repairs.slice(0, 6);

  const kpis: Array<{
    label: string;
    value: string;
    hint: string;
    accent?: string;
    onClick: () => void;
  }> = [
    {
      label: 'Total Mobile Repairs',
      value: String(stats.totalRepairs),
      hint: `${stats.activeCustomers} customers`,
      onClick: () => onOpenTab('repairs', 'All'),
    },
    {
      label: 'New Repairs',
      value: String(stats.newRepairs),
      hint: 'Received & Diagnosis',
      onClick: () => onOpenTab('repairs', 'Received'),
    },
    {
      label: 'Repair Started',
      value: String(stats.repairStarted),
      hint: 'Active on bench',
      accent: 'text-indigo-700 dark:text-indigo-400',
      onClick: () => onOpenTab('repairs', 'Repair Started'),
    },
    {
      label: 'Waiting for Parts',
      value: String(stats.waitingForParts),
      hint: 'Parts pending',
      accent: stats.waitingForParts > 0 ? 'text-amber-700 dark:text-amber-400' : undefined,
      onClick: () => onOpenTab('repairs', 'Waiting for Parts'),
    },
    {
      label: 'Repair Completed',
      value: String(stats.repairCompleted),
      hint: 'Completed & Ready',
      accent: 'text-teal-700 dark:text-teal-400',
      onClick: () => onOpenTab('repairs', 'Repair Completed'),
    },
    {
      label: 'Delivered Phones',
      value: String(stats.deliveredPhones),
      hint: 'Handed to customer',
      accent: 'text-emerald-700 dark:text-emerald-400',
      onClick: () => onOpenTab('repairs', 'Delivered'),
    },
    {
      label: "Today's Income",
      value: formatINR(stats.todayIncome, sym),
      hint: 'Payments collected today',
      accent: 'text-emerald-700 dark:text-emerald-400',
      onClick: () => onOpenTab('finance'),
    },
    {
      label: 'Pending Payments',
      value: formatINR(stats.pendingPayments, sym),
      hint: `${finance.pendingRepairs.length} open balance`,
      accent: stats.pendingPayments > 0 ? 'text-red-700 dark:text-red-400' : undefined,
      onClick: () => onOpenTab('finance'),
    },
  ];

  const isEmpty = repairs.length === 0 && parts.length === 0 && customers.length === 0;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {settings.shopName} · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isEmpty && (
            <button
              type="button"
              onClick={onLoadSampleData}
              disabled={loadingSample}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              {loadingSample ? 'Loading...' : 'Add Sample Records'}
            </button>
          )}
          <button
            type="button"
            onClick={onNewRepair}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Repair
          </button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={kpi.onClick}
            className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {kpi.label}
            </div>
            <div
              className={`mt-2 text-2xl sm:text-[26px] font-bold font-mono tabular-nums tracking-tight ${
                kpi.accent || 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {kpi.value}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
              {kpi.hint}
            </div>
          </button>
        ))}
      </div>

      {/* 7-day trend + Low stock panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold">7-Day Income & Expense</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Weekly income {formatINR(finance.income, sym)} · Expense {formatINR(finance.expense, sym)} · Net{' '}
                <span className={finance.profit >= 0 ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-red-700 dark:text-red-400 font-medium'}>
                  {formatINR(finance.profit, sym)}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTab('finance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Full report
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={finance.chartSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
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
                <Bar dataKey="income" name="Income" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expense" name="Expense" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Low stock alert card */}
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold">Low Stock Alerts</h2>
            <button
              type="button"
              onClick={() => onOpenTab('inventory')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Inventory
            </button>
          </div>

          {lowStockParts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Stock levels healthy</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {parts.length === 0
                  ? 'Add spare parts in Inventory to get low-stock alerts.'
                  : 'All spare parts are above minimum quantity.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {lowStockParts.map((part) => (
                <button
                  key={part.id}
                  type="button"
                  onClick={() => onOpenTab('inventory')}
                  className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{part.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {part.category} · Min {part.minStockLevel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-mono tabular-nums text-xs font-semibold shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {part.quantity} left
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Repairs */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold">Recent Repairs</h2>
          <button
            type="button"
            onClick={() => onOpenTab('repairs', 'All')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            View all
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentRepairs.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <Wrench className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <div className="text-sm font-medium">No repair job cards yet</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Register your first mobile repair to automatically generate a Job Card number, track status updates, and issue invoices.
            </p>
            <button
              type="button"
              onClick={onNewRepair}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create First Repair
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Job Card</th>
                  <th className="py-3 px-3">Customer</th>
                  <th className="py-3 px-3">Device</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-5 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentRepairs.map((repair) => {
                  const st = getStatusBadgeClasses(repair.status);
                  return (
                    <tr
                      key={repair.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-3 px-5 font-mono text-xs tabular-nums whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectRepair(repair)}
                          className="text-blue-700 dark:text-blue-400 font-medium hover:underline"
                        >
                          {repair.jobCardNumber}
                        </button>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium">{repair.customerName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {repair.customerMobile}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div>{repair.brand} {repair.model}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                          {repair.problemDescription}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`text-xs font-medium ${st.text}`}>{repair.status}</span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatDisplayDate(repair.repairDate)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap font-mono tabular-nums text-xs">
                        <span
                          className={
                            repair.remainingBalance > 0 && repair.status !== 'Cancelled'
                              ? 'text-red-700 dark:text-red-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400 font-medium'
                          }
                        >
                          {formatINR(repair.remainingBalance, sym)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
