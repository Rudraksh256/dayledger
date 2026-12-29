import React, { useState } from 'react';
import { ShieldCheck, Mail, Smartphone, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSupabaseConfigured } from '../lib/supabase';

export const AuthScreen: React.FC = () => {
  const { signInWithGoogle, signInWithEmailLink, enterLocalMode } = useStore();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    const err = await signInWithGoogle();
    if (err) setError(err);
    setBusy(false);
  };

  const handleEmailLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError('');
    setMessage('');
    setBusy(true);
    const { error: err } = await signInWithEmailLink(email.trim(), name.trim());
    if (err) setError(err);
    else setMessage('Check your inbox for the sign-in link!');
    setBusy(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="card w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="DayLedger" className="w-11 h-11 rounded-2xl shadow-sm" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">DayLedger</h1>
            <p className="text-xs text-slate-500">Habits · Attendance · Money · Split</p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 p-3 text-xs text-emerald-800 dark:text-emerald-200">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Invite-only &amp; private by design (max 30 users):</strong> Friends only see shared Split groups. Your habits, attendance, personal spending, and loans are strictly private.
          </span>
        </div>

        {isSupabaseConfigured ? (
          <div className="space-y-4">
            <button onClick={handleGoogle} disabled={busy} className="btn-secondary w-full py-2.5">
              Continue with Google
            </button>

            <div className="relative text-center text-xs text-slate-400">
              <span className="bg-white dark:bg-slate-900 px-2 relative z-10">or email link</span>
              <div className="absolute inset-x-0 top-1/2 border-t border-slate-200 dark:border-slate-800" />
            </div>

            <form onSubmit={handleEmailLink} className="space-y-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name (original name)"
                className="input"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="input"
              />
              <button type="submit" disabled={busy} className="btn-primary w-full">
                <Mail className="w-4 h-4" /> Send magic link
              </button>
            </form>
          </div>
        ) : (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 p-3 text-xs text-amber-800 dark:text-amber-200">
            Supabase env vars not set yet — you can use DayLedger immediately in offline local mode (IndexedDB) and connect Google/Email sync anytime by adding <code className="font-mono">VITE_SUPABASE_URL</code> and <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>.
          </div>
        )}

        {message && <p className="text-xs text-emerald-600 font-medium">{message}</p>}
        {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name (optional)"
              className="input"
            />
            <button onClick={() => enterLocalMode(name)} className="btn-primary shrink-0">
              Try now <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
            <Smartphone className="w-3.5 h-3.5" /> Installable PWA · Works offline on iOS, Android, macOS & Windows
          </p>
        </div>
      </div>
    </div>
  );
};
