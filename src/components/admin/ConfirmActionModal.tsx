import React, { useState } from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  requireReason?: boolean;
  reasonPlaceholder?: string;
  expectedPhrase?: string;
  onConfirm: (reason: string) => Promise<void> | void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm Action',
  tone = 'danger',
  requireReason = false,
  reasonPlaceholder = 'Enter audit reason (logged permanently)...',
  expectedPhrase,
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState('');
  const [phraseInput, setPhraseInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const phraseMismatch = Boolean(expectedPhrase && phraseInput.trim() !== expectedPhrase);

  const handleClose = () => {
    setReason('');
    setPhraseInput('');
    onCancel();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requireReason && !reason.trim()) return;
    if (phraseMismatch) return;
    setSubmitting(true);
    try {
      await onConfirm(reason.trim());
      setReason('');
      setPhraseInput('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0A1120] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`rounded-xl p-2.5 ${
                tone === 'danger'
                  ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                  : tone === 'warning'
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  : 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
              }`}
            >
              {tone === 'danger' ? <ShieldAlert className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <h3 id="confirm-modal-title" className="text-base font-bold text-white">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-white"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-300">{description}</p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {expectedPhrase && (
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                Type <span className="font-mono text-red-300 font-semibold">{expectedPhrase}</span> to confirm
              </label>
              <input
                type="text"
                required
                value={phraseInput}
                onChange={(e) => setPhraseInput(e.target.value)}
                placeholder={expectedPhrase}
                className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:border-red-500 focus:outline-none"
              />
            </div>
          )}

          {requireReason && (
            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                Mandatory Audit Reason
              </label>
              <textarea
                rows={2}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={reasonPlaceholder}
                className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-slate-700 bg-[#050914] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || phraseMismatch || (requireReason && !reason.trim())}
              className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
                tone === 'danger'
                  ? 'bg-red-600 hover:bg-red-700'
                  : tone === 'warning'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-orange-500 hover:bg-orange-600'
              }`}
            >
              {submitting ? 'Processing...' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
