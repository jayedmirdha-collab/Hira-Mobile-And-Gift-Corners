import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from './ui/Modal';
import type { Customer, PaymentMethod, RepairJob } from '../types';
import { PAYMENT_METHODS, POPULAR_BRANDS } from '../types';
import {
  calculateBalance,
  formatINR,
  generateJobCardNumber,
  normalizeDateStr,
  validateRepairInput,
  type ValidationErrors,
} from '../utils/shopLogic';

interface RepairFormModalProps {
  open: boolean;
  onClose: () => void;
  customers: Customer[];
  nextJobSeq: number;
  editingRepair: RepairJob | null;
  currencySymbol: string;
  onSaveNew: (payload: {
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
    paymentMethod: PaymentMethod;
    repairDate: string;
    expectedDeliveryDate?: string;
    technicianName?: string;
    partsUsed?: string;
    warrantyNote?: string;
  }) => Promise<void>;
  onSaveEdit: (
    id: string,
    payload: {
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
  ) => Promise<void>;
}

const inputCls =
  'w-full min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600';

export function RepairFormModal({
  open,
  onClose,
  customers,
  nextJobSeq,
  editingRepair,
  currencySymbol,
  onSaveNew,
  onSaveEdit,
}: RepairFormModalProps) {
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [brand, setBrand] = useState('Samsung');
  const [customBrand, setCustomBrand] = useState('');
  const [model, setModel] = useState('');
  const [imei, setImei] = useState('');
  const [color, setColor] = useState('');
  const [problemDescription, setProblemDescription] = useState('');
  const [accessoriesReceived, setAccessoriesReceived] = useState('');
  const [repairCost, setRepairCost] = useState('');
  const [advancePayment, setAdvancePayment] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [repairDate, setRepairDate] = useState(normalizeDateStr());
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [technicianName, setTechnicianName] = useState('');
  const [partsUsed, setPartsUsed] = useState('');
  const [warrantyNote, setWarrantyNote] = useState('');
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editingRepair) {
      setSelectedCustomerId(editingRepair.customerId);
      setCustomerName(editingRepair.customerName);
      setCustomerMobile(editingRepair.customerMobile);
      setCustomerAddress('');
      const known = POPULAR_BRANDS.includes(editingRepair.brand as (typeof POPULAR_BRANDS)[number]);
      setBrand(known ? editingRepair.brand : 'Other');
      setCustomBrand(known ? '' : editingRepair.brand);
      setModel(editingRepair.model);
      setImei(editingRepair.imei || '');
      setColor(editingRepair.color || '');
      setProblemDescription(editingRepair.problemDescription);
      setAccessoriesReceived(editingRepair.accessoriesReceived || '');
      setRepairCost(String(editingRepair.repairCost));
      setAdvancePayment(String(editingRepair.paidAmount));
      setPaymentMethod('Cash');
      setRepairDate(editingRepair.repairDate);
      setExpectedDeliveryDate(editingRepair.expectedDeliveryDate || '');
      setTechnicianName(editingRepair.technicianName || '');
      setPartsUsed(editingRepair.partsUsed || '');
      setWarrantyNote(editingRepair.warrantyNote || '');
    } else {
      setSelectedCustomerId('');
      setCustomerName('');
      setCustomerMobile('');
      setCustomerAddress('');
      setBrand('Samsung');
      setCustomBrand('');
      setModel('');
      setImei('');
      setColor('');
      setProblemDescription('');
      setAccessoriesReceived('');
      setRepairCost('');
      setAdvancePayment('0');
      setPaymentMethod('Cash');
      setRepairDate(normalizeDateStr());
      setExpectedDeliveryDate('');
      setTechnicianName('');
      setPartsUsed('');
      setWarrantyNote('');
    }
  }, [open, editingRepair]);

  const finalBrand = brand === 'Other' ? customBrand.trim() : brand;
  const costNum = Number(repairCost) || 0;
  const advNum = Number(advancePayment) || 0;
  const balancePreview = calculateBalance(costNum, advNum);
  const autoJobCard = editingRepair
    ? editingRepair.jobCardNumber
    : generateJobCardNumber(repairDate, nextJobSeq);

  const handleSelectExistingCustomer = (cid: string) => {
    setSelectedCustomerId(cid);
    const found = customers.find((c) => c.id === cid);
    if (found) {
      setCustomerName(found.name);
      setCustomerMobile(found.mobile);
      setCustomerAddress(found.address || '');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const validation = validateRepairInput({
      customerName,
      customerMobile,
      brand: finalBrand,
      model,
      imei,
      problemDescription,
      repairCost: costNum,
      advancePayment: advNum,
      repairDate,
    });
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setSubmitting(true);
    try {
      if (editingRepair) {
        await onSaveEdit(editingRepair.id, {
          customerName,
          customerMobile,
          brand: finalBrand,
          model,
          imei,
          color,
          problemDescription,
          accessoriesReceived,
          repairCost: costNum,
          paidAmount: advNum,
          expectedDeliveryDate,
          technicianName,
          partsUsed,
          warrantyNote,
        });
      } else {
        await onSaveNew({
          customerId: selectedCustomerId || undefined,
          customerName,
          customerMobile,
          customerAddress,
          brand: finalBrand,
          model,
          imei,
          color,
          problemDescription,
          accessoriesReceived,
          repairCost: costNum,
          advancePayment: advNum,
          paymentMethod,
          repairDate,
          expectedDeliveryDate,
          technicianName,
          partsUsed,
          warrantyNote,
        });
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingRepair ? 'Edit Repair Job Card' : 'New Mobile Repair Entry'}
      subtitle={`Job Card: ${autoJobCard}`}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* Auto Job Card Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
          <div className="text-slate-500 dark:text-slate-400">
            Automatic Job Card Number:{' '}
            <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
              {autoJobCard}
            </span>
          </div>
          <div className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Remaining Balance:{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {formatINR(balancePreview, currencySymbol)}
            </span>
          </div>
        </div>

        {/* Customer Section */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold font-display">Customer Details</h3>
          {!editingRepair && customers.length > 0 && (
            <div>
              <label htmlFor="existing-customer" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Select Saved Customer (optional)
              </label>
              <select
                id="existing-customer"
                value={selectedCustomerId}
                onChange={(e) => handleSelectExistingCustomer(e.target.value)}
                className={inputCls}
              >
                <option value="">+ Create new customer from details below</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.mobile}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rep-cust-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Customer Name *
              </label>
              <input
                id="rep-cust-name"
                type="text"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setErrors((p) => ({ ...p, customerName: '' }));
                }}
                placeholder="e.g. Rahul Verma"
                className={inputCls}
              />
              {errors.customerName && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.customerName}</p>}
            </div>

            <div>
              <label htmlFor="rep-cust-mobile" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Customer Mobile Number *
              </label>
              <input
                id="rep-cust-mobile"
                type="tel"
                value={customerMobile}
                onChange={(e) => {
                  setCustomerMobile(e.target.value);
                  setErrors((p) => ({ ...p, customerMobile: '' }));
                }}
                placeholder="e.g. 9876543210"
                className={inputCls}
              />
              {errors.customerMobile && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.customerMobile}</p>}
            </div>
          </div>

          {!editingRepair && !selectedCustomerId && (
            <div>
              <label htmlFor="rep-cust-addr" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Customer Address (optional)
              </label>
              <input
                id="rep-cust-addr"
                type="text"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Village / Area / Street"
                className={inputCls}
              />
            </div>
          )}
        </div>

        {/* Device Section */}
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold font-display">Phone Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rep-brand" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Phone Brand *
              </label>
              <select
                id="rep-brand"
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  setErrors((p) => ({ ...p, brand: '' }));
                }}
                className={inputCls}
              >
                {POPULAR_BRANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {brand === 'Other' && (
              <div>
                <label htmlFor="rep-brand-custom" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Enter Brand Name *
                </label>
                <input
                  id="rep-brand-custom"
                  type="text"
                  value={customBrand}
                  onChange={(e) => {
                    setCustomBrand(e.target.value);
                    setErrors((p) => ({ ...p, brand: '' }));
                  }}
                  placeholder="e.g. Lava, Micromax"
                  className={inputCls}
                />
                {errors.brand && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.brand}</p>}
              </div>
            )}

            <div>
              <label htmlFor="rep-model" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Mobile Model *
              </label>
              <input
                id="rep-model"
                type="text"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setErrors((p) => ({ ...p, model: '' }));
                }}
                placeholder="e.g. Galaxy A54 5G"
                className={inputCls}
              />
              {errors.model && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.model}</p>}
            </div>

            <div>
              <label htmlFor="rep-imei" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                IMEI Number (optional)
              </label>
              <input
                id="rep-imei"
                type="text"
                value={imei}
                onChange={(e) => setImei(e.target.value)}
                placeholder="15-digit IMEI"
                className={`${inputCls} font-mono`}
              />
              {errors.imei && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.imei}</p>}
            </div>

            <div>
              <label htmlFor="rep-color" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Phone Colour
              </label>
              <input
                id="rep-color"
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g. Midnight Black"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="rep-problem" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Problem Description *
            </label>
            <textarea
              id="rep-problem"
              rows={2}
              value={problemDescription}
              onChange={(e) => {
                setProblemDescription(e.target.value);
                setErrors((p) => ({ ...p, problemDescription: '' }));
              }}
              placeholder="Describe fault (e.g. broken display, battery drain, no charging, dead board)"
              className={`${inputCls} min-h-[72px]`}
            />
            {errors.problemDescription && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.problemDescription}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rep-accessories" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Accessories Received
              </label>
              <input
                id="rep-accessories"
                type="text"
                value={accessoriesReceived}
                onChange={(e) => setAccessoriesReceived(e.target.value)}
                placeholder="e.g. SIM tray, back cover, charger"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="rep-parts" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Parts Used (optional)
              </label>
              <input
                id="rep-parts"
                type="text"
                value={partsUsed}
                onChange={(e) => setPartsUsed(e.target.value)}
                placeholder="e.g. OLED Combo, Charging IC"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Billing & Schedule */}
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-semibold font-display">Cost, Payment & Schedule</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="rep-cost" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Repair Cost ({currencySymbol}) *
              </label>
              <input
                id="rep-cost"
                type="number"
                min="0"
                step="any"
                value={repairCost}
                onChange={(e) => {
                  setRepairCost(e.target.value);
                  setErrors((p) => ({ ...p, repairCost: '' }));
                }}
                placeholder="0"
                className={`${inputCls} font-mono tabular-nums`}
              />
              {errors.repairCost && <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.repairCost}</p>}
            </div>

            <div>
              <label htmlFor="rep-advance" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {editingRepair ? `Total Paid (${currencySymbol})` : `Advance Payment (${currencySymbol})`}
              </label>
              <input
                id="rep-advance"
                type="number"
                min="0"
                step="any"
                value={advancePayment}
                onChange={(e) => {
                  setAdvancePayment(e.target.value);
                  setErrors((p) => ({ ...p, advancePayment: '' }));
                }}
                placeholder="0"
                className={`${inputCls} font-mono tabular-nums`}
              />
              {errors.advancePayment && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{errors.advancePayment}</p>
              )}
            </div>

            <div>
              <label htmlFor="rep-balance-disp" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Remaining Balance ({currencySymbol})
              </label>
              <input
                id="rep-balance-disp"
                type="text"
                readOnly
                value={formatINR(balancePreview, currencySymbol)}
                className={`${inputCls} font-mono tabular-nums bg-slate-50 dark:bg-slate-900 font-semibold`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {!editingRepair && (
              <div>
                <label htmlFor="rep-method" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Advance Payment Mode
                </label>
                <select
                  id="rep-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className={inputCls}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="rep-date" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Repair Date *
              </label>
              <input
                id="rep-date"
                type="date"
                value={repairDate}
                disabled={Boolean(editingRepair)}
                onChange={(e) => setRepairDate(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="rep-delivery" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Expected Delivery Date
              </label>
              <input
                id="rep-delivery"
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rep-tech" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Technician Name
              </label>
              <input
                id="rep-tech"
                type="text"
                value={technicianName}
                onChange={(e) => setTechnicianName(e.target.value)}
                placeholder="e.g. Jayed / Shop Owner"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="rep-warranty" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Warranty Note (optional)
              </label>
              <input
                id="rep-warranty"
                type="text"
                value={warrantyNote}
                onChange={(e) => setWarrantyNote(e.target.value)}
                placeholder="e.g. 30 days display warranty"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : editingRepair
                ? 'Save Changes'
                : 'Register Repair Job'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
