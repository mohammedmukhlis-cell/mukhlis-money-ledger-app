import React, { useState } from 'react';
import { KeyRound, X } from 'lucide-react';

interface PassphraseModalProps {
  open: boolean;
  mode: 'export' | 'import';
  onSubmit: (passphrase: string) => void;
  onCancel: () => void;
}

export const PassphraseModal: React.FC<PassphraseModalProps> = ({
  open,
  mode,
  onSubmit,
  onCancel,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.length < 4) {
      setError('Passphrase must be at least 4 characters.');
      return;
    }
    if (mode === 'export' && passphrase !== confirmPassphrase) {
      setError('Passphrases do not match.');
      return;
    }
    const clean = passphrase;
    setPassphrase('');
    setConfirmPassphrase('');
    setError('');
    onSubmit(clean);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <form onSubmit={handleSubmit} className="fintech-card w-full max-w-sm p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300">
              <KeyRound size={16} />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {mode === 'export' ? 'Encrypt Backup' : 'Decrypt Backup'}
              </h3>
              <p className="text-xs text-zinc-500">AES-256-GCM local encryption</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 mb-4">
          <input
            type="password"
            value={passphrase}
            onChange={(e) => {
              setPassphrase(e.target.value);
              setError('');
            }}
            placeholder="Enter passphrase"
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
          />
          {mode === 'export' && (
            <input
              type="password"
              value={confirmPassphrase}
              onChange={(e) => {
                setConfirmPassphrase(e.target.value);
                setError('');
              }}
              placeholder="Confirm passphrase"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
            />
          )}
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-[#E4E4E0] dark:border-[#232329] text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold active:scale-[0.98] transition-transform"
          >
            {mode === 'export' ? 'Encrypt & Share' : 'Unlock & Import'}
          </button>
        </div>
      </form>
    </div>
  );
};
