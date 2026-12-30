import { Download, MessageCircle, Printer } from 'lucide-react';
import { Modal } from './ui/Modal';
import type { RepairJob, ShopSettings } from '../types';
import { DEFAULT_SHOP_LOGO } from '../types';
import {
  buildWhatsAppInvoiceUrl,
  formatDisplayDate,
  formatINR,
} from '../utils/shopLogic';
import { downloadRepairInvoicePdf } from '../utils/invoicePdf';

interface InvoiceModalProps {
  repair: RepairJob | null;
  settings: ShopSettings;
  onClose: () => void;
}

export function InvoiceModal({ repair, settings, onClose }: InvoiceModalProps) {
  if (!repair) return null;

  const sym = settings.currencySymbol || '₹';
  const waUrl = buildWhatsAppInvoiceUrl(repair, settings);
  const logoSrc = settings.logoUrl || DEFAULT_SHOP_LOGO;

  return (
    <Modal
      open={Boolean(repair)}
      onClose={onClose}
      title="Invoice & Receipt"
      subtitle={repair.jobCardNumber}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Action Bar */}
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => downloadRepairInvoicePdf(repair, settings)}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-sm font-medium transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Share WhatsApp
          </a>
        </div>

        {/* Printable Invoice Paper */}
        <div
          id="printable-invoice"
          className="bg-white text-slate-900 border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6"
        >
          {/* Shop Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-blue-700">
            <div className="flex items-start gap-3">
              <img
                src={logoSrc}
                alt={settings.shopName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
              />
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 leading-tight">
                  {settings.shopName}
                </h3>
                {settings.tagline && (
                  <p className="text-xs text-slate-600 mt-0.5">{settings.tagline}</p>
                )}
                <p className="text-xs text-slate-500 mt-1">{settings.address}</p>
                <p className="text-xs text-slate-500 font-mono">
                  {settings.contactNumber}
                  {settings.gstNumber ? ` · GST: ${settings.gstNumber}` : ''}
                </p>
              </div>
            </div>
            <div className="sm:text-right text-xs space-y-1 shrink-0">
              <div className="font-display font-bold text-sm text-blue-700">REPAIR INVOICE</div>
              <div className="font-mono font-semibold text-slate-900">{repair.jobCardNumber}</div>
              <div className="text-slate-500">Date: {formatDisplayDate(repair.repairDate)}</div>
              <div className="text-slate-600 font-medium">Status: {repair.status}</div>
            </div>
          </div>

          {/* Customer & Device */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-slate-900">Billed To</div>
              <div className="text-sm font-medium text-slate-900">{repair.customerName}</div>
              <div className="font-mono text-slate-600">{repair.customerMobile}</div>
              {repair.expectedDeliveryDate && (
                <div className="text-slate-500">
                  Expected Delivery: {formatDisplayDate(repair.expectedDeliveryDate)}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-slate-900">Device Details</div>
              <div className="text-sm font-medium text-slate-900">
                {repair.brand} {repair.model}
              </div>
              <div className="text-slate-600">
                {repair.color ? `Colour: ${repair.color}` : 'Colour: N/A'}
              </div>
              {repair.imei && <div className="font-mono text-slate-600">IMEI: {repair.imei}</div>}
            </div>
          </div>

          {/* Reported Issue */}
          <div className="bg-slate-50 rounded-lg p-3.5 text-xs space-y-1.5 border border-slate-200">
            <div className="font-semibold text-slate-900">Problem Reported</div>
            <p className="text-slate-700">{repair.problemDescription}</p>
            {repair.accessoriesReceived && (
              <p className="text-slate-500">Accessories: {repair.accessoriesReceived}</p>
            )}
            {repair.partsUsed && <p className="text-slate-500">Parts Used: {repair.partsUsed}</p>}
          </div>

          {/* Charges Table */}
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-xs text-slate-600 text-left">
                <th className="py-2 font-semibold">Description</th>
                <th className="py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-2.5 text-slate-800">
                  Mobile Repair Service ({repair.brand} {repair.model})
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums font-medium">
                  {formatINR(repair.repairCost, sym)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-slate-600">Advance Payment</td>
                <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                  {formatINR(repair.advancePayment, sym)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-slate-600">Total Paid to Date</td>
                <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700 font-medium">
                  {formatINR(repair.paidAmount, sym)}
                </td>
              </tr>
              <tr className="bg-blue-50">
                <td className="py-3 px-2 font-semibold text-blue-900">Remaining Balance Due</td>
                <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-blue-700">
                  {formatINR(repair.remainingBalance, sym)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Terms */}
          <div className="pt-2 space-y-1 text-[11px] text-slate-500 whitespace-pre-line border-t border-slate-200">
            <div className="font-semibold text-slate-700">
              Terms & Warranty ({settings.warrantyDays} Days)
            </div>
            <p>{repair.warrantyNote || settings.invoiceTerms}</p>
          </div>

          <div className="pt-6 grid grid-cols-2 gap-8 text-[11px] text-slate-500">
            <div className="border-t border-slate-300 pt-1.5">Customer Signature</div>
            <div className="border-t border-slate-300 pt-1.5 text-right">Authorized Signatory</div>
          </div>

          {settings.invoiceFooter && (
            <p className="text-center text-xs text-slate-500 pt-2">{settings.invoiceFooter}</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
