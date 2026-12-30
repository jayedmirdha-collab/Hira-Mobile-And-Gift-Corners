import { useCallback, useEffect, useState } from 'react';
import {
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Plus,
  Settings,
  Sun,
  Users,
  Wrench,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { RepairsView } from './components/RepairsView';
import { CustomersView } from './components/CustomersView';
import { InventoryView } from './components/InventoryView';
import { FinanceView } from './components/FinanceView';
import { SettingsView } from './components/SettingsView';
import { RepairFormModal } from './components/RepairFormModal';
import { RepairDetailModal } from './components/RepairDetailModal';
import { InvoiceModal } from './components/InvoiceModal';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { ToastStack, type ToastMessage } from './components/ui/Toast';
import {
  adjustPartStock,
  buildBackupPayload,
  collectRepairPayment,
  createCustomer,
  createExpense,
  createInventoryPart,
  createRepairJob,
  deleteCustomer,
  deleteExpense,
  deleteInventoryPart,
  deleteRepairJob,
  fetchAllShopData,
  loadSampleShopData,
  recordBackupLog,
  restoreFromBackupPayload,
  updateCustomer,
  updateInventoryPart,
  updateRepairDetails,
  updateRepairStatus,
  updateShopSettings,
  type ShopDataBundle,
} from './lib/db';
import type {
  AppTab,
  BackupPayload,
  Customer,
  Expense,
  InventoryPart,
  PaymentMethod,
  RepairJob,
  RepairStatus,
  ShopSettings,
  StockLogType,
} from './types';
import { DEFAULT_SETTINGS, DEFAULT_SHOP_LOGO } from './types';

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'repairs', label: 'Repairs', shortLabel: 'Repairs', icon: Wrench },
  { id: 'customers', label: 'Customers', shortLabel: 'Clients', icon: Users },
  { id: 'inventory', label: 'Inventory', shortLabel: 'Parts', icon: Package },
  { id: 'finance', label: 'Income & Expense', shortLabel: 'Finance', icon: IndianRupee },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

type PendingDelete =
  | { kind: 'repair'; item: RepairJob }
  | { kind: 'customer'; item: Customer }
  | { kind: 'part'; item: InventoryPart }
  | { kind: 'expense'; item: Expense }
  | null;

function ShopWorkspace() {
  const { user, authReady, logOut } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<AppTab>('dashboard');
  const [repairStatusPreset, setRepairStatusPreset] = useState<RepairStatus | 'All'>('All');
  const [data, setData] = useState<ShopDataBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  const [repairFormOpen, setRepairFormOpen] = useState(false);
  const [editingRepair, setEditingRepair] = useState<RepairJob | null>(null);
  const [selectedRepair, setSelectedRepair] = useState<RepairJob | null>(null);
  const [invoiceRepair, setInvoiceRepair] = useState<RepairJob | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [deleting, setDeleting] = useState(false);
  const [lastAutoBackup, setLastAutoBackup] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const refreshData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const bundle = await fetchAllShopData(user.uid, user.email);
      setData(bundle);
      // Automatic local safety snapshot
      try {
        const snap = buildBackupPayload(bundle);
        window.localStorage.setItem(`hira-auto-backup-${user.uid}`, JSON.stringify(snap));
        setLastAutoBackup(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
      } catch {
        // Ignore storage quota warnings cleanly
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load shop records.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) {
      void refreshData();
    } else if (authReady && !user) {
      setData(null);
      setLoading(false);
    }
  }, [authReady, user, refreshData]);

  // Keep selectedRepair synced when data refreshes
  useEffect(() => {
    if (!selectedRepair || !data) return;
    const latest = data.repairs.find((r) => r.id === selectedRepair.id);
    if (latest) setSelectedRepair(latest);
  }, [data, selectedRepair?.id]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 text-sm">
        Loading Hira Repairing Shop...
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const settings: ShopSettings = data?.settings || {
    id: user.uid,
    ownerId: user.uid,
    ...DEFAULT_SETTINGS,
  };

  const openTab = (nextTab: AppTab, statusPreset?: RepairStatus | 'All') => {
    if (statusPreset) setRepairStatusPreset(statusPreset);
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === 'repair') {
        await deleteRepairJob(pendingDelete.item.id);
        if (selectedRepair?.id === pendingDelete.item.id) setSelectedRepair(null);
        notify('success', `Deleted job card ${pendingDelete.item.jobCardNumber}.`);
      } else if (pendingDelete.kind === 'customer') {
        await deleteCustomer(pendingDelete.item.id);
        notify('success', `Deleted customer ${pendingDelete.item.name}.`);
      } else if (pendingDelete.kind === 'part') {
        await deleteInventoryPart(pendingDelete.item.id);
        notify('success', `Deleted part ${pendingDelete.item.name}.`);
      } else if (pendingDelete.kind === 'expense') {
        await deleteExpense(pendingDelete.item.id);
        notify('success', `Deleted expense ${pendingDelete.item.title}.`);
      }
      setPendingDelete(null);
      await refreshData();
    } catch {
      notify('error', 'Delete failed. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (!data || !user) return;
    const payload = buildBackupPayload(data);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hira-repair-shop-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    await recordBackupLog(user.uid, 'Manual JSON Export', {
      repairCount: data.repairs.length,
      customerCount: data.customers.length,
      partCount: data.inventory.length,
      expenseCount: data.expenses.length,
      paymentCount: data.payments.length,
    });
    notify('success', 'Backup JSON downloaded and logged.');
    await refreshData();
  };

  const handleRestoreBackup = async (payload: BackupPayload) => {
    if (!user) return;
    await restoreFromBackupPayload(user.uid, payload);
    await recordBackupLog(user.uid, 'Restored from JSON Backup', {
      repairCount: payload.repairs?.length || 0,
      customerCount: payload.customers?.length || 0,
      partCount: payload.inventory?.length || 0,
      expenseCount: payload.expenses?.length || 0,
      paymentCount: payload.payments?.length || 0,
    });
    notify('success', 'Backup restored successfully.');
    await refreshData();
  };

  const handleLoadSampleData = async () => {
    if (!user) return;
    setLoadingSample(true);
    try {
      await loadSampleShopData(user.uid, settings.nextJobSeq || 1, user.displayName || 'Admin');
      notify('success', 'Sample repair records added.');
      await refreshData();
    } catch {
      notify('error', 'Could not add sample records.');
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <img
            src={settings.logoUrl || DEFAULT_SHOP_LOGO}
            alt="Hira Repairing Shop"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display font-bold text-sm leading-tight truncate">
              Hira Repairing Shop
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {settings.shopName}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openTab(item.id)}
                className={`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          <div className="px-2 py-1 text-xs">
            <div className="font-medium truncate">{user.displayName || 'Shop Admin'}</div>
            <div className="text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <button
              type="button"
              onClick={() => void logOut()}
              aria-label="Sign out"
              className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile compact top bar (54px <= 15% cap with 58px bottom nav) */}
        <header className="lg:hidden sticky top-0 z-30 h-[54px] px-4 flex items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={settings.logoUrl || DEFAULT_SHOP_LOGO}
              alt="Hira Repairing Shop"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-md object-cover bg-white shrink-0"
            />
            <span className="font-display font-bold text-sm truncate">Hira Repairing Shop</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingRepair(null);
                setRepairFormOpen(true);
              }}
              aria-label="New Repair"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-blue-700 text-white"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="h-8 w-48 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : loadError ? (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 p-6 space-y-3">
              <h2 className="font-display font-semibold text-red-700 dark:text-red-400">
                Could not load shop data
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 break-words">{loadError}</p>
              <button
                type="button"
                onClick={() => void refreshData()}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium"
              >
                Retry
              </button>
            </div>
          ) : data ? (
            <>
              {tab === 'dashboard' && (
                <DashboardView
                  repairs={data.repairs}
                  payments={data.payments}
                  expenses={data.expenses}
                  parts={data.inventory}
                  customers={data.customers}
                  settings={settings}
                  onNewRepair={() => {
                    setEditingRepair(null);
                    setRepairFormOpen(true);
                  }}
                  onSelectRepair={setSelectedRepair}
                  onOpenTab={openTab}
                  onLoadSampleData={handleLoadSampleData}
                  loadingSample={loadingSample}
                />
              )}

              {tab === 'repairs' && (
                <RepairsView
                  repairs={data.repairs}
                  settings={settings}
                  initialStatusFilter={repairStatusPreset}
                  onNewRepair={() => {
                    setEditingRepair(null);
                    setRepairFormOpen(true);
                  }}
                  onSelectRepair={setSelectedRepair}
                  onEditRepair={(r) => {
                    setEditingRepair(r);
                    setRepairFormOpen(true);
                  }}
                  onInvoiceRepair={setInvoiceRepair}
                  onRequestDelete={(r) => setPendingDelete({ kind: 'repair', item: r })}
                />
              )}

              {tab === 'customers' && (
                <CustomersView
                  customers={data.customers}
                  repairs={data.repairs}
                  settings={settings}
                  onCreateCustomer={async (payload) => {
                    await createCustomer(user.uid, payload);
                    notify('success', 'Customer added.');
                    await refreshData();
                  }}
                  onUpdateCustomer={async (id, payload) => {
                    await updateCustomer(id, payload);
                    notify('success', 'Customer updated.');
                    await refreshData();
                  }}
                  onRequestDelete={(c) => setPendingDelete({ kind: 'customer', item: c })}
                  onSelectRepair={setSelectedRepair}
                />
              )}

              {tab === 'inventory' && (
                <InventoryView
                  parts={data.inventory}
                  stockLogs={data.stockLogs}
                  settings={settings}
                  onCreatePart={async (payload) => {
                    await createInventoryPart(user.uid, payload);
                    notify('success', 'Spare part added to inventory.');
                    await refreshData();
                  }}
                  onUpdatePart={async (id, payload) => {
                    await updateInventoryPart(id, payload);
                    notify('success', 'Spare part updated.');
                    await refreshData();
                  }}
                  onAdjustStock={async (part, type: StockLogType, qty, reason) => {
                    await adjustPartStock(user.uid, part, type, qty, reason);
                    notify('success', `Stock updated for ${part.name}.`);
                    await refreshData();
                  }}
                  onRequestDelete={(part) => setPendingDelete({ kind: 'part', item: part })}
                />
              )}

              {tab === 'finance' && (
                <FinanceView
                  payments={data.payments}
                  expenses={data.expenses}
                  repairs={data.repairs}
                  settings={settings}
                  onCreateExpense={async (payload) => {
                    await createExpense(user.uid, payload);
                    notify('success', 'Expense recorded.');
                    await refreshData();
                  }}
                  onRequestDeleteExpense={(expense) => setPendingDelete({ kind: 'expense', item: expense })}
                  onSelectRepair={setSelectedRepair}
                />
              )}

              {tab === 'settings' && (
                <SettingsView
                  settings={settings}
                  backups={data.backups}
                  lastAutoBackup={lastAutoBackup}
                  onSaveSettings={async (updates) => {
                    await updateShopSettings(user.uid, updates);
                    notify('success', 'Shop settings saved.');
                    await refreshData();
                  }}
                  onDownloadBackup={handleDownloadBackup}
                  onRestoreBackup={handleRestoreBackup}
                  onNotify={notify}
                />
              )}
            </>
          ) : null}
        </main>

        {/* Mobile Bottom Tab Bar (58px + 54px header = 112px = 13.3% of 844px viewport) */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[58px] pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-6 items-center"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                  active
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Modals */}
      <RepairFormModal
        open={repairFormOpen}
        onClose={() => {
          setRepairFormOpen(false);
          setEditingRepair(null);
        }}
        customers={data?.customers || []}
        nextJobSeq={settings.nextJobSeq || 1}
        editingRepair={editingRepair}
        currencySymbol={settings.currencySymbol || '₹'}
        onSaveNew={async (payload) => {
          const res = await createRepairJob(user.uid, {
            ...payload,
            currentSeq: settings.nextJobSeq || 1,
            updatedBy: user.displayName || 'Admin',
          });
          notify('success', `Created job card ${res.repair.jobCardNumber}.`);
          await refreshData();
        }}
        onSaveEdit={async (id, payload) => {
          await updateRepairDetails(id, payload);
          notify('success', 'Repair job card updated.');
          await refreshData();
        }}
      />

      <RepairDetailModal
        repair={selectedRepair}
        settings={settings}
        onClose={() => setSelectedRepair(null)}
        onUpdateStatus={async (repair, status, note) => {
          await updateRepairStatus(repair, status, note, user.displayName || 'Admin');
          notify('success', `Status updated to ${status}.`);
          await refreshData();
        }}
        onCollectPayment={async (repair, amount, method: PaymentMethod, note, date) => {
          await collectRepairPayment(user.uid, repair, amount, method, note, date);
          notify('success', `Payment recorded for ${repair.jobCardNumber}.`);
          await refreshData();
        }}
        onOpenInvoice={(r) => setInvoiceRepair(r)}
        onEdit={(r) => {
          setEditingRepair(r);
          setRepairFormOpen(true);
        }}
        onRequestDelete={(r) => setPendingDelete({ kind: 'repair', item: r })}
      />

      <InvoiceModal
        repair={invoiceRepair}
        settings={settings}
        onClose={() => setInvoiceRepair(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        busy={deleting}
        title={
          pendingDelete?.kind === 'repair'
            ? `Delete ${pendingDelete.item.jobCardNumber}?`
            : pendingDelete?.kind === 'customer'
              ? `Delete ${pendingDelete.item.name}?`
              : pendingDelete?.kind === 'part'
                ? `Delete ${pendingDelete.item.name}?`
                : 'Delete expense entry?'
        }
        description="This action permanently deletes the record from your database to prevent accidental data loss. Please confirm."
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ShopWorkspace />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
