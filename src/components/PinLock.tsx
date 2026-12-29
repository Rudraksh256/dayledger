import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { verifyPin } from '../lib/pin';
import { useStore } from '../context/StoreContext';

export const PinLock: React.FC = () => {
  const { data, unlockApp, signOut } = useStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data.settings.pin_hash || !data.settings.pin_salt) {
      unlockApp();
      return;
    }
    const ok = await verifyPin(pin, data.settings.pin_hash, data.settings.pin_salt);
    if (ok) {
      setError('');
      unlockApp();
    } else {
      setError('Incorrect PIN. Try again.');
      setPin('');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <form onSubmit={handleSubmit} className="card w-full max-w-sm p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-brand-950 text-brand-600 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold">DayLedger Locked</h1>
          <p className="text-sm text-slate-500 mt-1">Enter your app lock PIN to continue.</p>
        </div>
        <input
          type="password"
          inputMode="numeric"
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="••••"
          className="input text-center text-xl tracking-[0.4em]"
          autoFocus
        />
        {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
        <button type="submit" className="btn-primary w-full">Unlock</button>
        <button type="button" onClick={() => void signOut()} className="text-xs text-slate-500 hover:underline">
          Sign out & clear local cache
        </button>
      </form>
    </div>
  );
};
