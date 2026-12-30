import { useMemo, useState, type FormEvent } from 'react';
import { History, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { Modal } from './ui/Modal';
import type { Customer, RepairJob, ShopSettings } from '../types';
import {
  filterCustomers,
  formatDisplayDate,
  formatINR,
  getStatusBadgeClasses,
  validateCustomerInput,
  type ValidationErrors,
} from '../utils/shopLogic';

interface CustomersViewProps {
  customers: Customer[];
  repairs: RepairJob[];
  settings: ShopSettings;
  onCreateCustomer: (data: {
    name: string;
    mobile: string;
    email?: string;
    address?: string;
    notes?: string;
  }) => Promise<void>;
  onUpdateCustomer: (
    id: string,
    data: { name: string; mobile: string; email?: string; address?: string; notes?: string }
  ) => Promise<void>;
  onRequestDelete: (customer: Customer) => void;
  onSelectRepair: (repair: RepairJob) => void;
}

const inputCls =
  'w-full min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600';

export function CustomersView({
  customers,
  repairs,
  settings,
  onCreateCustomer,
  onUpdateCustomer,
  onRequestDelete,
  onSelectRepair,
}: CustomersViewProps) {
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [historyCustomer, setHistoryCustomer] = useState<Customer | null>(null);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [saving, setSaving] = useState(false);

  const sym = settings.currencySymbol || '₹';
  const filtered = useMemo(() => filterCustomers(customers, query), [customers, query]);

  const repairsByCustomer = useMemo(() => {
    const map = new Map<string, RepairJob[]>();
    for (const r of repairs) {
      const list = map.get(r.customerId) || [];
      list.push(r);
      map.set(r.customerId, list);
    }
    return map;
  }, [repairs]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setMobile('');
    setEmail('');
    setAddress('');
    setNotes('');
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setName(c.name);
    setMobile(c.mobile);
    setEmail(c.email || '');
    setAddress(c.address || '');
    setNotes(c.notes || '');
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs = validateCustomerInput({ name, mobile, email });
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      const payload = { name, mobile, email, address, notes };
      if (editing) await onUpdateCustomer(editing.id, payload);
      else await onCreateCustomer(payload);
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const historyRepairs = historyCustomer ? repairsByCustomer.get(historyCustomer.id) || [] : [];
  const historyTotalSpent = historyRepairs
    .filter((r) => r.status !== 'Cancelled')
    .reduce((s, r) => s + r.paidAmount, 0);
  const historyPending = historyRepairs
    .filter((r) => r.status !== 'Cancelled')
    .reduce((s, r) => s + r.remainingBalance, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {customers.length} saved customer records
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="search"
          aria-label="Search customers"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer by name or mobile..."
          className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-12 text-center space-y-2">
          <Users className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-medium">No customers found</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Customers are saved automatically when creating repairs, or add one directly here.
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-3">Mobile</th>
                  <th className="py-3 px-3 text-right">Repairs</th>
                  <th className="py-3 px-3 text-right">Paid</th>
                  <th className="py-3 px-3 text-right">Pending</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((c) => {
                  const list = repairsByCustomer.get(c.id) || [];
                  const paid = list
                    .filter((r) => r.status !== 'Cancelled')
                    .reduce((s, r) => s + r.paidAmount, 0);
                  const pending = list
                    .filter((r) => r.status !== 'Cancelled')
                    .reduce((s, r) => s + r.remainingBalance, 0);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-4">
                        <div className="font-medium">{c.name}</div>
                        {c.address && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                            {c.address}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums whitespace-nowrap">
                        {c.mobile}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs">
                        {list.length}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatINR(paid, sym)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span
                          className={
                            pending > 0
                              ? 'text-red-700 dark:text-red-400 font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {formatINR(pending, sym)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setHistoryCustomer(c)}
                            aria-label={`View repair history for ${c.name}`}
                            title="Repair History"
                            className="p-2 rounded-lg text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            aria-label={`Edit ${c.name}`}
                            title="Edit"
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(c)}
                            aria-label={`Delete ${c.name}`}
                            title="Delete"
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
      )}

      {/* Add/Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Customer' : 'Add Customer'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="cust-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Customer Name *
            </label>
            <input
              id="cust-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors((p) => ({ ...p, name: '' }));
              }}
              className={inputCls}
            />
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="cust-mobile" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Mobile Number *
            </label>
            <input
              id="cust-mobile"
              type="tel"
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value);
                setErrors((p) => ({ ...p, mobile: '' }));
              }}
              className={`${inputCls} font-mono`}
            />
            {errors.mobile && <p className="text-xs text-red-600 mt-1">{errors.mobile}</p>}
          </div>
          <div>
            <label htmlFor="cust-email" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Email (optional)
            </label>
            <input
              id="cust-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
            />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
          </div>
          <div>
            <label htmlFor="cust-address" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Address (optional)
            </label>
            <input
              id="cust-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="cust-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Notes (optional)
            </label>
            <textarea
              id="cust-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={`${inputCls} min-h-[70px]`}
            />
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Customer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Repair History Modal */}
      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={historyCustomer?.name || 'Customer History'}
        subtitle={historyCustomer ? `${historyCustomer.mobile}${historyCustomer.address ? ` · ${historyCustomer.address}` : ''}` : ''}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800 text-sm">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Repairs</div>
              <div className="font-mono font-bold text-lg tabular-nums">{historyRepairs.length}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Paid</div>
              <div className="font-mono font-bold text-lg tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatINR(historyTotalSpent, sym)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Pending Due</div>
              <div className={`font-mono font-bold text-lg tabular-nums ${historyPending > 0 ? 'text-red-700 dark:text-red-400' : ''}`}>
                {formatINR(historyPending, sym)}
              </div>
            </div>
          </div>

          {historyRepairs.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No repairs recorded for this customer yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {historyRepairs.map((r) => {
                const st = getStatusBadgeClasses(r.status);
                return (
                  <div key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setHistoryCustomer(null);
                          onSelectRepair(r);
                        }}
                        className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        {r.jobCardNumber}
                      </button>
                      <div className="text-sm font-medium">
                        {r.brand} {r.model} — <span className={st.text}>{r.status}</span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDisplayDate(r.repairDate)} · {r.problemDescription}
                      </div>
                    </div>
                    <div className="text-xs font-mono tabular-nums sm:text-right shrink-0">
                      <div>Paid {formatINR(r.paidAmount, sym)} / {formatINR(r.repairCost, sym)}</div>
                      {r.remainingBalance > 0 && r.status !== 'Cancelled' && (
                        <div className="text-red-700 dark:text-red-400 font-semibold">
                          Due {formatINR(r.remainingBalance, sym)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
