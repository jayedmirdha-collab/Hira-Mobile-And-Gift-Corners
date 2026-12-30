import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Download, Moon, Sun, Upload, ShieldCheck } from 'lucide-react';
import type { BackupLog, BackupPayload, ShopSettings } from '../types';
import { DEFAULT_SHOP_LOGO } from '../types';
import { useTheme } from '../context/ThemeContext';

interface SettingsViewProps {
  settings: ShopSettings;
  backups: BackupLog[];
  lastAutoBackup: string | null;
  onSaveSettings: (updates: Partial<ShopSettings>) => Promise<void>;
  onDownloadBackup: () => Promise<void>;
  onRestoreBackup: (payload: BackupPayload) => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const inputCls =
  'w-full min-h-[42px] px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600';

export function SettingsView({
  settings,
  backups,
  lastAutoBackup,
  onSaveSettings,
  onDownloadBackup,
  onRestoreBackup,
  onNotify,
}: SettingsViewProps) {
  const { theme, toggleTheme } = useTheme();
  const [shopName, setShopName] = useState(settings.shopName);
  const [tagline, setTagline] = useState(settings.tagline || '');
  const [address, setAddress] = useState(settings.address);
  const [contactNumber, setContactNumber] = useState(settings.contactNumber);
  const [email, setEmail] = useState(settings.email || '');
  const [gstNumber, setGstNumber] = useState(settings.gstNumber || '');
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl || DEFAULT_SHOP_LOGO);
  const [warrantyDays, setWarrantyDays] = useState(String(settings.warrantyDays));
  const [invoiceTerms, setInvoiceTerms] = useState(settings.invoiceTerms || '');
  const [invoiceFooter, setInvoiceFooter] = useState(settings.invoiceFooter || '');
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setShopName(settings.shopName);
    setTagline(settings.tagline || '');
    setAddress(settings.address);
    setContactNumber(settings.contactNumber);
    setEmail(settings.email || '');
    setGstNumber(settings.gstNumber || '');
    setLogoUrl(settings.logoUrl || DEFAULT_SHOP_LOGO);
    setWarrantyDays(String(settings.warrantyDays));
    setInvoiceTerms(settings.invoiceTerms || '');
    setInvoiceFooter(settings.invoiceFooter || '');
  }, [settings]);

  const handleLogoFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Please select a valid image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 220;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        if (compressed.length > 110000) {
          onNotify('error', 'Image is too large even after resizing. Choose a smaller logo.');
          return;
        }
        setLogoUrl(compressed);
        onNotify('success', 'Logo loaded. Click Save Settings to apply.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      onNotify('error', 'Shop Name cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await onSaveSettings({
        shopName,
        tagline,
        address,
        contactNumber,
        email,
        gstNumber,
        logoUrl,
        warrantyDays: Number(warrantyDays) || 0,
        invoiceTerms,
        invoiceFooter,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.repairs)) {
        onNotify('error', 'Invalid backup file format.');
        return;
      }
      await onRestoreBackup(parsed);
    } catch {
      onNotify('error', 'Could not read backup JSON file.');
    } finally {
      setRestoring(false);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Settings & Backups</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Configure shop branding, invoice text, theme preference, and automatic backups
        </p>
      </div>

      {/* Shop & Invoice Settings */}
      <form
        onSubmit={handleSave}
        className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <img
            src={logoUrl || DEFAULT_SHOP_LOGO}
            alt="Shop logo preview"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
          />
          <div className="space-y-1.5">
            <h2 className="font-display text-base font-semibold">Shop Logo & Branding</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Appears on dashboard header, printable invoices, and exported PDFs.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Upload Logo
              </button>
              <button
                type="button"
                onClick={() => setLogoUrl(DEFAULT_SHOP_LOGO)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Reset Default
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-shop-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Shop Name *
            </label>
            <input
              id="set-shop-name"
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="set-contact" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Shop Contact Number
            </label>
            <input
              id="set-contact"
              type="tel"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-tagline" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Subtitle / Tagline
            </label>
            <input
              id="set-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-address" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Shop Address
            </label>
            <input
              id="set-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="set-email" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Shop Email
            </label>
            <input
              id="set-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="set-gst" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              GST Number (optional)
            </label>
            <input
              id="set-gst"
              type="text"
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="set-currency" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Currency
            </label>
            <input
              id="set-currency"
              type="text"
              readOnly
              value="Indian Rupees (₹ INR)"
              className={`${inputCls} bg-slate-50 dark:bg-slate-900`}
            />
          </div>
          <div>
            <label htmlFor="set-warranty" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Default Repair Warranty (Days)
            </label>
            <input
              id="set-warranty"
              type="number"
              min="0"
              max="3650"
              value={warrantyDays}
              onChange={(e) => setWarrantyDays(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-terms" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Invoice Terms & Conditions
            </label>
            <textarea
              id="set-terms"
              rows={3}
              value={invoiceTerms}
              onChange={(e) => setInvoiceTerms(e.target.value)}
              className={`${inputCls} min-h-[84px]`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-footer" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Invoice Footer Greeting
            </label>
            <input
              id="set-footer"
              type="text"
              value={invoiceFooter}
              onChange={(e) => setInvoiceFooter(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Appearance */}
      <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Switch between crisp Light Mode and comfortable Dark Mode.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium whitespace-nowrap shrink-0"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
        </button>
      </div>

      {/* Data Backup & Restore */}
      <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold">Automatic Data Backup & Restore</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All records are stored permanently in Cloud Firestore. An automatic local snapshot is
              saved on every change{lastAutoBackup ? ` (last saved ${lastAutoBackup})` : ''}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onDownloadBackup}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Download className="w-4 h-4" />
            Download JSON Backup
          </button>

          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={restoring}
            onClick={() => restoreInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            {restoring ? 'Restoring...' : 'Restore from Backup'}
          </button>
        </div>

        {backups.length > 0 && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Recent Backup History
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {backups.slice(0, 6).map((b) => (
                <div key={b.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium">{b.label}</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {b.repairCount} repairs · {b.customerCount} customers · {b.backupDate}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
