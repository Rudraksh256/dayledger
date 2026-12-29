import React, { useEffect, useState } from 'react';
import { Bell, Download, Upload, Trash2, Lock, LogOut, ShieldCheck, RotateCcw, Smartphone } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { hashPin } from '../../lib/pin';
import { isWithinRestoreWindow } from '../../lib/userCap';
import type { AppData } from '../../types/models';

export const SettingsPage: React.FC = () => {
  const {
    data,
    updateSettings,
    restoreBackup,
    signOut,
    resetLocalData,
    restoreTrashItem,
    purgeTrashItem,
    pendingSyncCount,
    userEmail,
    authMode,
  } = useStore();
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [installPrompt, setInstallPrompt] = useState<Event & { prompt?: () => Promise<void> } | null>(null);
  const [installMsg, setInstallMsg] = useState('');

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as Event & { prompt?: () => Promise<void> });
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length < 4) {
      setPinMsg('PIN must be at least 4 digits.');
      return;
    }
    const { hash, salt } = await hashPin(newPin);
    updateSettings({ pin_hash: hash, pin_salt: salt });
    setNewPin('');
    setPinMsg('App lock PIN enabled.');
  };

  const handleBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dayledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (parsed && parsed.settings && Array.isArray(parsed.habits)) {
          restoreBackup(parsed);
          alert('Backup restored successfully.');
        }
      } catch {
        alert('Invalid backup file.');
      }
    };
    reader.readAsText(file);
  };

  const requestNotifications = async () => {
    if (!('Notification' in window)) {
      setNotifMsg('Notifications are not supported in this browser. On iOS, add DayLedger to your Home Screen first.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifMsg(perm === 'granted' ? 'Notifications enabled!' : 'Permission denied or dismissed.');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500">
          {authMode === 'supabase' ? `Signed in as ${userEmail}` : 'Offline Local Mode (IndexedDB)'}
        </p>
      </div>

      {/* Preferences */}
      <section className="card p-5 space-y-4">
        <h2 className="font-semibold">Appearance & Locale</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs text-slate-500">
            <span>Display name (shown in Split groups)</span>
            <input
              className="input"
              value={data.settings.display_name}
              onChange={(e) => updateSettings({ display_name: e.target.value })}
            />
          </label>
          <label className="space-y-1 text-xs text-slate-500">
            <span>Theme</span>
            <select
              className="input"
              value={data.settings.theme}
              onChange={(e) => updateSettings({ theme: e.target.value as 'light' | 'dark' | 'system' })}
            >
              <option value="system">System default</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className="space-y-1 text-xs text-slate-500">
            <span>Currency</span>
            <select
              className="input"
              value={data.settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value })}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </label>
          <label className="space-y-1 text-xs text-slate-500">
            <span>Week starts on</span>
            <select
              className="input"
              value={data.settings.week_start}
              onChange={(e) => updateSettings({ week_start: Number(e.target.value) as 0 | 1 })}
            >
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </label>
        </div>
      </section>

      {/* App Lock PIN */}
      <section className="card p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><Lock className="w-4 h-4" /> App Lock PIN</h2>
        <form onSubmit={handleSavePin} className="flex flex-wrap gap-2">
          <input
            type="password"
            inputMode="numeric"
            className="input w-40"
            placeholder="4–8 digit PIN"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
          />
          <button type="submit" className="btn-primary">
            {data.settings.pin_hash ? 'Update PIN' : 'Enable PIN'}
          </button>
          {data.settings.pin_hash && (
            <button
              type="button"
              onClick={() => {
                updateSettings({ pin_hash: null, pin_salt: null });
                setPinMsg('App lock PIN removed.');
              }}
              className="btn-secondary"
            >
              Remove
            </button>
          )}
        </form>
        {pinMsg && <p className="text-xs text-emerald-600">{pinMsg}</p>}
      </section>

      {/* Install App (PWA) */}
      <section className="card p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <Smartphone className="w-4 h-4" /> Install App on Device
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {installPrompt ? (
            <button
              onClick={async () => {
                if (installPrompt.prompt) {
                  await installPrompt.prompt();
                  setInstallPrompt(null);
                  setInstallMsg('Install prompt opened.');
                }
              }}
              className="btn-primary"
            >
              <Smartphone className="w-4 h-4" /> Install DayLedger
            </button>
          ) : (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              On iOS Safari tap Share then Add to Home Screen. On macOS, Windows, or Android use the browser address bar Install icon.
            </p>
          )}
        </div>
        {installMsg && <p className="text-xs" style={{ color: 'var(--status-ok)' }}>{installMsg}</p>}
      </section>

      {/* Notifications */}
      <section className="card p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><Bell className="w-4 h-4" /> Notifications</h2>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {(
            [
              ['notify_classes', 'Class reminders'],
              ['notify_habits', 'Habit reminders'],
              ['notify_budgets', 'Budget alerts (80%/100%)'],
              ['notify_dues', 'Loan due dates'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={data.settings[key]}
                onChange={(e) => updateSettings({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
        </div>
        <button onClick={() => void requestNotifications()} className="btn-secondary">
          Enable Browser / PWA Notifications
        </button>
        {notifMsg && <p className="text-xs text-slate-600 dark:text-slate-300">{notifMsg}</p>}
        <p className="text-[11px] text-slate-500">
          On iOS, Web Push notifications require adding DayLedger to your Home Screen (Share → Add to Home Screen).
        </p>
      </section>

      {/* Recently Deleted / 30-day Trash */}
      <section className="card p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2">
          <RotateCcw className="w-4 h-4 text-slate-500" /> Recently Deleted (30-day restore)
        </h2>
        {data.trash.filter((item) => isWithinRestoreWindow(item.deleted_at)).length === 0 ? (
          <p className="text-xs text-slate-500">Trash is empty. Deleted items can be restored here for 30 days.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.trash
              .filter((item) => isWithinRestoreWindow(item.deleted_at))
              .map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium truncate block">{item.label}</span>
                    <span className="text-xs text-slate-500 capitalize">
                      {item.entity} · deleted {new Date(item.deleted_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => restoreTrashItem(item)} className="btn-secondary py-1 px-2.5 text-xs">
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Permanently delete "${item.label}"? This cannot be undone.`)) {
                          purgeTrashItem(item);
                        }
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1"
                      title="Delete permanently"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Privacy & Backup */}
      <section className="card p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Backup, Restore & Account</h2>
        {pendingSyncCount > 0 && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
            {pendingSyncCount} offline change(s) have not finished syncing yet. Stay online or export a JSON backup before signing out.
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button onClick={handleBackup} className="btn-secondary">
            <Download className="w-4 h-4" /> Export JSON Backup
          </button>
          <label className="btn-secondary cursor-pointer">
            <Upload className="w-4 h-4" /> Restore Backup
            <input type="file" accept="application/json" className="hidden" onChange={(e) => handleRestore(e.target.files?.[0])} />
          </label>
          <button
            onClick={() => {
              if (pendingSyncCount > 0) {
                const ok = confirm(
                  `You have ${pendingSyncCount} unsynced offline change(s). Signing out clears the local cache and will lose them. Export a backup first, or click Cancel to wait for sync.`
                );
                if (!ok) return;
              }
              void signOut();
            }}
            className="btn-secondary"
          >
            <LogOut className="w-4 h-4" /> Sign Out & Wipe Cache
          </button>
          <button
            onClick={() => {
              if (confirm('Reset all local data to defaults? This cannot be undone.')) resetLocalData();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-medium px-3.5 py-2 text-sm"
          >
            <Trash2 className="w-4 h-4" /> Delete Account Data
          </button>
        </div>
      </section>
    </div>
  );
};
