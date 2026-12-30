import { useMemo, useState } from 'react';
import {
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { RepairJob, RepairStatus, ShopSettings } from '../types';
import { REPAIR_STATUSES } from '../types';
import {
  buildWhatsAppInvoiceUrl,
  filterRepairs,
  formatDisplayDate,
  formatINR,
  getStatusBadgeClasses,
} from '../utils/shopLogic';

interface RepairsViewProps {
  repairs: RepairJob[];
  settings: ShopSettings;
  initialStatusFilter?: RepairStatus | 'All';
  onNewRepair: () => void;
  onSelectRepair: (repair: RepairJob) => void;
  onEditRepair: (repair: RepairJob) => void;
  onInvoiceRepair: (repair: RepairJob) => void;
  onRequestDelete: (repair: RepairJob) => void;
}

export function RepairsView({
  repairs,
  settings,
  initialStatusFilter = 'All',
  onNewRepair,
  onSelectRepair,
  onEditRepair,
  onInvoiceRepair,
  onRequestDelete,
}: RepairsViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RepairStatus | 'All'>(initialStatusFilter);
  const sym = settings.currencySymbol || '₹';

  const filtered = useMemo(
    () => filterRepairs(repairs, query, statusFilter),
    [repairs, query, statusFilter]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Repairs & Job Cards</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {filtered.length} of {repairs.length} records shown
          </p>
        </div>
        <button
          type="button"
          onClick={onNewRepair}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Repair Entry
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="search"
            aria-label="Search repairs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Job Card #, name, mobile, IMEI, or model..."
            className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by repair status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as RepairStatus | 'All')}
          className="min-h-[44px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 md:w-52"
        >
          <option value="All">All Statuses</option>
          {REPAIR_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-12 text-center space-y-2">
          <p className="text-sm font-medium">No matching repair job cards</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {repairs.length === 0
              ? 'Create your first repair job card to start tracking devices.'
              : 'Try clearing your search or choosing another status filter.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile card list */}
          <div className="space-y-3 md:hidden">
            {filtered.map((repair) => {
              const st = getStatusBadgeClasses(repair.status);
              const waUrl = buildWhatsAppInvoiceUrl(repair, settings);
              return (
                <div
                  key={repair.id}
                  className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectRepair(repair)}
                        className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        {repair.jobCardNumber}
                      </button>
                      <div className="text-sm font-semibold mt-0.5 truncate">
                        {repair.brand} {repair.model}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {repair.customerName} · {repair.customerMobile}
                      </div>
                    </div>
                    <span className={`text-xs font-semibold whitespace-nowrap ${st.text}`}>
                      {repair.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {repair.problemDescription}
                  </p>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatDisplayDate(repair.repairDate)}
                    </span>
                    <span className="font-mono tabular-nums">
                      Total {formatINR(repair.repairCost, sym)} · Due{' '}
                      <strong
                        className={
                          repair.remainingBalance > 0 && repair.status !== 'Cancelled'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }
                      >
                        {formatINR(repair.remainingBalance, sym)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectRepair(repair)}
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
                    >
                      Manage
                    </button>
                    <button
                      type="button"
                      onClick={() => onInvoiceRepair(repair)}
                      aria-label={`Invoice for ${repair.jobCardNumber}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Share ${repair.jobCardNumber} on WhatsApp`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Job Card</th>
                    <th className="py-3 px-3">Customer</th>
                    <th className="py-3 px-3">Device & IMEI</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-3 text-right">Balance</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((repair) => {
                    const st = getStatusBadgeClasses(repair.status);
                    const waUrl = buildWhatsAppInvoiceUrl(repair, settings);
                    return (
                      <tr
                        key={repair.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectRepair(repair)}
                            className="text-blue-700 dark:text-blue-400 font-semibold hover:underline"
                          >
                            {repair.jobCardNumber}
                          </button>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-medium">{repair.customerName}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {repair.customerMobile}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium whitespace-nowrap">
                            {repair.brand} {repair.model}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[210px]">
                            {repair.imei ? `IMEI ${repair.imei} · ` : ''}
                            {repair.problemDescription}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`text-xs font-medium ${st.text}`}>{repair.status}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          {formatINR(repair.repairCost, sym)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          <span
                            className={
                              repair.remainingBalance > 0 && repair.status !== 'Cancelled'
                                ? 'text-red-700 dark:text-red-400 font-semibold'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }
                          >
                            {formatINR(repair.remainingBalance, sym)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                          {formatDisplayDate(repair.repairDate)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onInvoiceRepair(repair)}
                              title="Invoice / PDF"
                              aria-label={`Invoice for ${repair.jobCardNumber}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Share on WhatsApp"
                              aria-label={`Share ${repair.jobCardNumber} on WhatsApp`}
                              className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => onEditRepair(repair)}
                              title="Edit"
                              aria-label={`Edit ${repair.jobCardNumber}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDelete(repair)}
                              title="Delete"
                              aria-label={`Delete ${repair.jobCardNumber}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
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
          </div>
        </>
      )}
    </div>
  );
}
