import { Moon, ShieldCheck, Smartphone, Sun, FileText, Package } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { DEFAULT_SHOP_LOGO, WORKBENCH_HERO_IMAGE } from '../types';

export function LoginView() {
  const { signInWithGoogle, signingIn, authError, clearAuthError } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 items-stretch">
        {/* Left editorial photograph */}
        <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-slate-900">
          <img
            src={WORKBENCH_HERO_IMAGE}
            alt="Hira Repairing Shop precision mobile repair workbench"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/25" />

          <div className="relative z-10 p-10 flex items-center gap-3">
            <img
              src={DEFAULT_SHOP_LOGO}
              alt="Hira Repairing Shop emblem"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover bg-white"
            />
            <span className="font-display font-bold text-lg text-white tracking-tight">
              Hira Repairing Shop
            </span>
          </div>

          <div className="relative z-10 p-10 space-y-5 max-w-xl">
            <h1 className="font-display text-3xl xl:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
              Run your mobile repair counter with clarity and control.
            </h1>
            <p className="text-slate-200 text-base leading-relaxed">
              Built for Hira Mobile And Gift Corners to manage job cards, live repair stages,
              spare parts inventory, PDF and WhatsApp invoices, daily profit, and safe cloud backups.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15 text-sm text-slate-200">
              <div className="space-y-1">
                <Smartphone className="w-4 h-4 text-blue-300" />
                <div className="font-medium text-white">Job Cards</div>
                <div className="text-xs text-slate-300">Auto-numbered intake & IMEI tracking</div>
              </div>
              <div className="space-y-1">
                <FileText className="w-4 h-4 text-blue-300" />
                <div className="font-medium text-white">Instant Bills</div>
                <div className="text-xs text-slate-300">PDF export, print & WhatsApp share</div>
              </div>
              <div className="space-y-1">
                <Package className="w-4 h-4 text-blue-300" />
                <div className="font-medium text-white">Parts & Ledger</div>
                <div className="text-xs text-slate-300">Low-stock alerts & ₹ profit reports</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right sign-in panel */}
        <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-white dark:bg-slate-950">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 lg:invisible">
              <img
                src={DEFAULT_SHOP_LOGO}
                alt="Hira Repairing Shop emblem"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-800 bg-white"
              />
              <span className="font-display font-bold text-base tracking-tight">
                Hira Repairing Shop
              </span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          <div className="w-full max-w-sm mx-auto my-12 space-y-6">
            <div className="space-y-2">
              <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                Hira Mobile And Gift Corners
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]">
                Sign in to shop dashboard
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Access your permanently saved repair job cards, customer history, inventory, and
                financial records. Customer phone numbers and IMEIs are strictly protected per account.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300 space-y-1"
              >
                <p>{authError}</p>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="text-xs font-medium underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white font-medium text-sm transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#ffffff"
                  d="M21.8 12.23c0-.7-.06-1.38-.18-2.03H12v3.84h5.5a4.7 4.7 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.46Z"
                />
                <path
                  fill="#e2e8f0"
                  d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z"
                />
                <path
                  fill="#cbd5e1"
                  d="M6.28 13.74a6 6 0 0 1 0-3.48V7.62H2.87a10 10 0 0 0 0 8.76l3.41-2.64Z"
                />
                <path
                  fill="#f8fafc"
                  d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.98 14.76 2 12 2a10 10 0 0 0-9.13 5.62l3.41 2.64C7.09 7.85 9.34 6.05 12 6.05Z"
                />
              </svg>
              <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
            </button>

            <div className="lg:hidden rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <img
                src={WORKBENCH_HERO_IMAGE}
                alt="Mobile repair workbench"
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover"
              />
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 pt-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Secured with verified Google sign-in and private database rules. Records stay saved
                permanently and can be exported as JSON backups anytime.
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-900 pt-4">
            <span>Hira Mobile And Gift Corners</span>
            <span>Currency: Indian Rupees (₹)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
