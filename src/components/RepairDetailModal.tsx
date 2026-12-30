import { useEffect, useState, type FormEvent } from 'react';
import {
  FileText,
  IndianRupee,
  MessageCircle,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Modal } from './ui/Modal';
import type { PaymentMethod, RepairJob, RepairStatus, ShopSettings } from '../types';
import { PAYMENT_METHODS, REPAIR_STATUSES } from '../types';
import {
  buildWhatsAppInvoiceUrl,
  formatDisplayDate,
  formatINR,
  getStatusBadgeClasses,
  getStatusProgressPercent,
  normalizeDateStr,
} from '../utils/shopLogic';

interface RepairDetailModalProps {
  repair: RepairJob | null;
  settings: ShopSettings;
  onClose: () => void;
  onUpdateStatus: (repair: RepairJob, status: RepairStatus, note: string) => Promise<void>;
  onCollectPayment: (
    repair: RepairJob,
    amount: number,
    method: PaymentMethod,
    note: string,
    date: string
  ) => Promise<void>;
  onOpenInvoice: (repair: RepairJob) => void;
  onEdit: (repair: RepairJob) => void;
  onRequestDelete: (repair: RepairJob) => void;
}

export function RepairDetailModal({
  repair,
  settings,
  onClose,
  onUpdateStatus,
  onCollectPayment,
  onOpenInvoice,
  onEdit,
  onRequestDelete,
}: RepairDetailModalProps) {
  const [nextStatus, setNextStatus] = useState<RepairStatus>(repair?.status || 'Received');
  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payNote, setPayNote] = useState('');
  const [payDate, setPayDate] = useState(normalizeDateStr());
  const [collecting, setCollecting] = useState(false);
  const [payError, setPayError] = useState('');

  useEffect(() => {
    if (repair) {
      setNextStatus(repair.status);
      setStatusNote('');
      setPayError('');
    }
  }, [repair?.id, repair?.status]);

  if (!repair) return null;

  const sym = settings.currencySymbol || '₹';
  const stStyle = getStatusBadgeClasses(repair.status);
  const progress = getStatusProgressPercent(repair.status);
  const waUrl = buildWhatsAppInvoiceUrl(repair, settings);

  const handleStatusSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUpdatingStatus(true);
    try {
      await onUpdateStatus(repair, nextStatus, statusNote);
      setStatusNote('');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handlePaymentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(payAmount);
    if (!Number.isFinite(num) || num <= 0) {
      setPayError('Enter a valid amount greater than 0.');
      return;
    }
    setPayError('');
    setCollecting(true);
    try {
      await onCollectPayment(repair, num, payMethod, payNote, payDate);
      setPayAmount('');
      setPayNote('');
    } finally {
      setCollecting(false);
    }
  };

  return (
    <Modal
      open={Boolean(repair)}
      onClose={onClose}
      title={`${repair.brand} ${repair.model}`}
      subtitle={`${repair.jobCardNumber} · ${repair.customerName} (${repair.customerMobile})`}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Progress & Quick Actions */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-sm font-semibold ${stStyle.text}`}>
              Current Status: {repair.status}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {repair.status === 'Cancelled' ? 'Cancelled' : `${progress}% complete`}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${stStyle.bar}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenInvoice(repair)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Invoice / PDF
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-medium transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Share on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(repair);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestDelete(repair);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium transition-colors ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>

        {/* Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 border-y border-slate-200 dark:border-slate-800 text-sm">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Repair Cost</div>
            <div className="font-mono font-semibold tabular-nums mt-0.5">{formatINR(repair.repairCost, sym)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Paid to Date</div>
            <div className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {formatINR(repair.paidAmount, sym)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Remaining</div>
            <div
              className={`font-mono font-semibold tabular-nums mt-0.5 ${
                repair.remainingBalance > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {formatINR(repair.remainingBalance, sym)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Expected Delivery</div>
            <div className="font-medium mt-0.5 text-xs sm:text-sm">
              {repair.expectedDeliveryDate ? formatDisplayDate(repair.expectedDeliveryDate) : 'TBD'}
            </div>
          </div>
        </div>

        {/* Device Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Problem Description</span>
              <span className="text-slate-800 dark:text-slate-200">{repair.problemDescription}</span>
            </div>
            {repair.accessoriesReceived && (
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">Accessories Received</span>
                <span>{repair.accessoriesReceived}</span>
              </div>
            )}
            {repair.partsUsed && (
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">Parts Used</span>
                <span>{repair.partsUsed}</span>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">IMEI Number</span>
              <span className="font-mono">{repair.imei || 'Not provided'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Colour / Technician</span>
              <span>
                {repair.color || '—'} · {repair.technicianName || 'Shop Technician'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400 block">Received Date</span>
              <span>{formatDisplayDate(repair.repairDate)}</span>
            </div>
          </div>
        </div>

        {/* Update Status Form */}
        <form
          onSubmit={handleStatusSubmit}
          className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800"
        >
          <h3 className="text-sm font-semibold font-display">Update Repair Status</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              aria-label="New repair status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as RepairStatus)}
              className="min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700"
            >
              {REPAIR_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label="Status update note"
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional note (e.g. Ordered display)"
              className="min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 sm:col-span-2"
            />
          </div>
          <button
            type="submit"
            disabled={updatingStatus}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-xs font-medium transition-colors disabled:opacity-60"
          >
            {updatingStatus ? 'Updating...' : 'Save Status Update'}
          </button>
        </form>

        {/* Collect Balance Payment */}
        {repair.remainingBalance > 0 && repair.status !== 'Cancelled' && (
          <form
            onSubmit={handlePaymentSubmit}
            className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold font-display inline-flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Collect Payment
              </h3>
              <button
                type="button"
                onClick={() => setPayAmount(String(repair.remainingBalance))}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Fill full balance ({formatINR(repair.remainingBalance, sym)})
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="number"
                min="1"
                step="any"
                aria-label="Payment amount"
                value={payAmount}
                onChange={(e) => {
                  setPayAmount(e.target.value);
                  setPayError('');
                }}
                placeholder={`Amount (${sym})`}
                className="min-h-[42px] px-3 py-2 rounded-lg text-sm font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700"
              />
              <select
                aria-label="Payment method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Payment date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <input
              type="text"
              aria-label="Payment note"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Optional note (e.g. Final delivery payment)"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700"
            />
            {payError && <p className="text-xs text-red-600 dark:text-red-400">{payError}</p>}
            <button
              type="submit"
              disabled={collecting}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors disabled:opacity-60"
            >
              {collecting ? 'Recording...' : 'Record Payment'}
            </button>
          </form>
        )}

        {/* Status History Timeline */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-semibold font-display">Status History</h3>
          <div className="space-y-3">
            {(repair.statusHistory || []).map((entry, idx) => (
              <div
                key={`${entry.date}-${entry.status}-${idx}`}
                className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-sm pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 last:pb-0"
              >
                <div>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{entry.status}</span>
                  <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-xs text-slate-600 dark:text-slate-400">{entry.note}</span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                  {formatDisplayDate(entry.date)} · {entry.updatedBy}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
