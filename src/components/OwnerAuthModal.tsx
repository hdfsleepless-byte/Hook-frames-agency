import { useEffect, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { ActionPillButton } from './ActionPillButton';

interface OwnerAuthModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: (token: string) => void;
}

export function OwnerAuthModal({ open, onClose, onUnlocked }: OwnerAuthModalProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setPasscode('');
    setError('');
    setConfigured(null);

    let cancelled = false;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (!cancelled) {
          setConfigured(Boolean(data.configured));
          window.requestAnimationFrame(() => inputRef.current?.focus());
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConfigured(true);
          setError('Could not reach the server. Please try again.');
        }
      });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = passcode.trim();
    if (trimmed.length < 4) {
      setError('Enter a passcode with at least 4 characters.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.token) {
        if (res.status === 409) {
          setConfigured(true);
        }
        setError(data.error || 'Incorrect passcode.');
        return;
      }

      onUnlocked(data.token);
    } catch {
      setError('Network error while checking passcode.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
      data-testid="owner-auth-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0908]/88 backdrop-blur-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-[28px] bg-[#171210] border border-[rgba(255,232,214,0.18)] p-6 sm:p-7 relative shadow-[0_28px_84px_-20px_rgba(255,90,31,0.35)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close passcode prompt"
          className="absolute top-4 right-4 w-10 h-10 rounded-full border border-[rgba(255,232,214,0.18)] text-[#F6EFE9] flex items-center justify-center hover:border-[#FF8F45] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-11 h-11 rounded-full bg-[#FF5A1F]/16 border border-[#FF8F45]/35 text-[#FF8F45] flex items-center justify-center">
          <Lock className="w-5 h-5" />
        </div>

        <h2
          id="owner-auth-title"
          className="mt-4 text-xl font-bold text-[#F6EFE9] tracking-tight"
        >
          {configured === false ? 'Set owner passcode' : 'Enter passcode'}
        </h2>
        <p className="mt-1.5 text-sm text-[#A69D95] leading-relaxed">
          {configured === false
            ? 'First-time setup: enter your owner passcode to lock and unlock the live site editor.'
            : 'Enter your owner passcode to edit videos, pricing and contact info.'}
        </p>

        {configured === null ? (
          <p className="mt-6 text-sm text-[#A69D95]">Checking access...</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="owner-passcode-input"
                className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#A69D95] mb-2"
              >
                Passcode
              </label>
              <input
                ref={inputRef}
                id="owner-passcode-input"
                type="password"
                autoComplete="current-password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-[#110D0B] border border-[rgba(255,232,214,0.16)] text-[#F6EFE9] placeholder:text-[#A69D95]/50 focus:border-[#FF8F45]"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-[#FF8F45]">
                {error}
              </p>
            )}

            <ActionPillButton
              type="submit"
              variant="primary"
              disabled={submitting}
              className="w-full"
            >
              {submitting
                ? 'Checking...'
                : configured === false
                  ? 'Set passcode & unlock'
                  : 'Unlock editor'}
            </ActionPillButton>
          </form>
        )}
      </div>
    </div>
  );
}
