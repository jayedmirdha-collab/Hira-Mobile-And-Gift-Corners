import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { Modal } from './ui/Modal';
import type { InventoryPart, ShopSettings, StockLog, StockLogType } from '../types';
import { PART_CATEGORIES } from '../types';
import {
  formatDisplayDate,
  formatINR,
  isLowStock,
  validatePartInput,
  type ValidationErrors,
} from '../utils/shopLogic';

interface InventoryViewProps {
  parts: InventoryPart[];
  stockLogs: StockLog[];
  settings: ShopSettings;
  onCreatePart: (data: Omit<InventoryPart, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdatePart: (
    id: string,
    data: Partial<Omit<InventoryPart, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>;
  onAdjustStock: (
    part: InventoryPart,
    type: StockLogType,
    qty: number,
    reason: string
  ) => Promise<void>;
  onRequestDelete: (part: InventoryPart) => void;
}

const inputCls =
  'w-full min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600';

export function InventoryView({
  parts,
  stockLogs,
  settings,
  onCreatePart,
  onUpdatePart,
  onAdjustStock,
  onRequestDelete,
}: InventoryViewProps) {
  const [subTab, setSubTab] = useState<'parts' | 'history'>('parts');
  const [query, setQuery] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  // Add/Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryPart | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<string>(PART_CATEGORIES[0]);
  const [compatibleModels, setCompatibleModels] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [minStockLevel, setMinStockLevel] = useState('3');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [sellingPrice, setSellingPrice] = useState('0');
  const [supplier, setSupplier] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [saving, setSaving] = useState(false);

  // Stock adjustment modal state
  const [stockTarget, setStockTarget] = useState<InventoryPart | null>(null);
  const [adjType, setAdjType] = useState<StockLogType>('in');
  const [adjQty, setAdjQty] = useState('1');
  const [adjReason, setAdjReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const sym = settings.currencySymbol || '₹';
  const lowStockCount = parts.filter(isLowStock).length;

  const filteredParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parts.filter((p) => {
      if (onlyLowStock && !isLowStock(p)) return false;
      if (!q) return true;
      return [p.name, p.sku || '', p.category, p.compatibleModels || '', p.supplier || '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [parts, query, onlyLowStock]);

  const stockValue = parts.reduce((sum, p) => sum + p.quantity * p.purchasePrice, 0);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSku('');
    setCategory(PART_CATEGORIES[0]);
    setCompatibleModels('');
    setQuantity('0');
    setMinStockLevel('3');
    setPurchasePrice('0');
    setSellingPrice('0');
    setSupplier('');
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (p: InventoryPart) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku || '');
    setCategory(p.category);
    setCompatibleModels(p.compatibleModels || '');
    setQuantity(String(p.quantity));
    setMinStockLevel(String(p.minStockLevel));
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setSupplier(p.supplier || '');
    setErrors({});
    setFormOpen(true);
  };

  const handleSavePart = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name,
      sku,
      category,
      compatibleModels,
      quantity: Number(quantity) || 0,
      minStockLevel: Number(minStockLevel) || 0,
      purchasePrice: Number(purchasePrice) || 0,
      sellingPrice: Number(sellingPrice) || 0,
      supplier,
    };
    const errs = validatePartInput(payload);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      if (editing) await onUpdatePart(editing.id, payload);
      else await onCreatePart(payload);
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleStockAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!stockTarget) return;
    setAdjusting(true);
    try {
      await onAdjustStock(stockTarget, adjType, Number(adjQty) || 0, adjReason);
      setStockTarget(null);
      setAdjReason('');
      setAdjQty('1');
    } finally {
      setAdjusting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Inventory & Spare Parts</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {parts.length} items · Stock value{' '}
            <span className="font-mono tabular-nums font-medium">{formatINR(stockValue, sym)}</span>
            {lowStockCount > 0 && (
              <span className="text-amber-700 dark:text-amber-400 font-medium">
                {' '}· {lowStockCount} low stock
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Spare Part
        </button>
      </div>

      {/* Sub-navigation & filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setSubTab('parts')}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
              subTab === 'parts'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Spare Parts ({parts.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
              subTab === 'history'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Stock History ({stockLogs.length})
          </button>
        </div>

        {subTab === 'parts' && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 sm:max-w-md justify-end">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="search"
                aria-label="Search spare parts"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search part name, SKU, model..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyLowStock((v) => !v)}
              className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                onlyLowStock
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Low Stock ({lowStockCount})
            </button>
          </div>
        )}
      </div>

      {subTab === 'parts' ? (
        filteredParts.length === 0 ? (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-6 py-12 text-center space-y-2">
            <Package className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-medium">No spare parts found</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add displays, batteries, charging boards, and accessories to track stock and margins.
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Part Name</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3 text-right">Stock</th>
                    <th className="py-3 px-3 text-right">Purchase</th>
                    <th className="py-3 px-3 text-right">Selling</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredParts.map((part) => {
                    const low = isLowStock(part);
                    return (
                      <tr key={part.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="py-3 px-4">
                          <div className="font-medium">{part.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {part.sku ? `${part.sku} · ` : ''}
                            {part.compatibleModels || part.supplier || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {part.category}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          <span
                            className={
                              low
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-slate-900 dark:text-slate-100 font-medium'
                            }
                          >
                            {part.quantity}
                          </span>
                          <span className="text-slate-400 ml-1">/ min {part.minStockLevel}</span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          {formatINR(part.purchasePrice, sym)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {formatINR(part.sellingPrice, sym)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setStockTarget(part);
                                setAdjType('in');
                                setAdjQty('1');
                                setAdjReason('');
                              }}
                              title="Adjust Stock"
                              aria-label={`Adjust stock for ${part.name}`}
                              className="p-2 rounded-lg text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            >
                              <ArrowDownUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(part)}
                              title="Edit Part"
                              aria-label={`Edit ${part.name}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDelete(part)}
                              title="Delete Part"
                              aria-label={`Delete ${part.name}`}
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
        )
      ) : (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          {stockLogs.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No stock movement history recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-3">Part</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3 text-right">Change</th>
                    <th className="py-3 px-3 text-right">Qty</th>
                    <th className="py-3 px-4">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stockLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDisplayDate(log.logDate)}
                      </td>
                      <td className="py-3 px-3 font-medium whitespace-nowrap">{log.partName}</td>
                      <td className="py-3 px-3 text-xs capitalize whitespace-nowrap">{log.type}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span
                          className={
                            log.quantityChange > 0
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : log.quantityChange < 0
                                ? 'text-red-700 dark:text-red-400 font-semibold'
                                : ''
                          }
                        >
                          {log.quantityChange > 0 ? `+${log.quantityChange}` : log.quantityChange}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap text-slate-500">
                        {log.previousQty} → {log.newQty}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {log.reason || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Part Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Spare Part' : 'Add Spare Part'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSavePart} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="part-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Part Name *
              </label>
              <input
                id="part-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Samsung A54 Original AMOLED Folder"
                className={inputCls}
              />
              {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="part-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Category *
              </label>
              <select
                id="part-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                {PART_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="part-sku" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                SKU / Code (optional)
              </label>
              <input
                id="part-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="part-qty" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Quantity in Stock *
              </label>
              <input
                id="part-qty"
                type="number"
                min="0"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
              {errors.quantity && <p className="text-xs text-red-600 mt-1">{errors.quantity}</p>}
            </div>
            <div>
              <label htmlFor="part-min" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Low Stock Alert Threshold *
              </label>
              <input
                id="part-min"
                type="number"
                min="0"
                value={minStockLevel}
                onChange={(e) => setMinStockLevel(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="part-buy" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Purchase Price ({sym}) *
              </label>
              <input
                id="part-buy"
                type="number"
                min="0"
                step="any"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="part-sell" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Selling Price ({sym}) *
              </label>
              <input
                id="part-sell"
                type="number"
                min="0"
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="part-models" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Compatible Models
              </label>
              <input
                id="part-models"
                type="text"
                value={compatibleModels}
                onChange={(e) => setCompatibleModels(e.target.value)}
                placeholder="e.g. A54, A54s"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="part-supplier" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Supplier Name
              </label>
              <input
                id="part-supplier"
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className={inputCls}
              />
            </div>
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
              {saving ? 'Saving...' : 'Save Part'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(stockTarget)}
        onClose={() => setStockTarget(null)}
        title="Adjust Stock Quantity"
        subtitle={stockTarget ? `${stockTarget.name} · Current stock: ${stockTarget.quantity}` : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleStockAdjust} className="space-y-4">
          <div>
            <label htmlFor="adj-type" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Adjustment Type
            </label>
            <select
              id="adj-type"
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as StockLogType)}
              className={inputCls}
            >
              <option value="in">Stock In (Add received quantity)</option>
              <option value="out">Stock Out (Used / Sold)</option>
              <option value="adjustment">Set Exact Count</option>
            </select>
          </div>
          <div>
            <label htmlFor="adj-qty" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {adjType === 'adjustment' ? 'New Exact Quantity' : 'Quantity'}
            </label>
            <input
              id="adj-qty"
              type="number"
              min="0"
              value={adjQty}
              onChange={(e) => setAdjQty(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="adj-reason" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Reason / Note
            </label>
            <input
              id="adj-reason"
              type="text"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Used for HRS-20261230-0001"
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStockTarget(null)}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adjusting}
              className="min-h-[42px] px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium disabled:opacity-60"
            >
              {adjusting ? 'Updating...' : 'Update Stock'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
