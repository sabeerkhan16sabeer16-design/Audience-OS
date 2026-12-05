import { useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import {
  OAUTH_PROVIDERS,
  type OAuthProviderId,
  type ReadyProfilePreset,
} from '../data/reachData';

interface OAuthConsentModalProps {
  providerId: OAuthProviderId;
  readyProfile: ReadyProfilePreset;
  onCancel: () => void;
  onAllowAndConnect: (payload: {
    accountName: string;
    handle: string;
    scopes: string[];
    connectedEmail?: string;
  }) => Promise<void>;
}

export function OAuthConsentModal({
  providerId,
  readyProfile,
  onCancel,
  onAllowAndConnect,
}: OAuthConsentModalProps) {
  const spec =
    OAUTH_PROVIDERS.find((p) => p.id === providerId) ?? OAUTH_PROVIDERS[0];
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initials = readyProfile.accountName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onAllowAndConnect({
        accountName: readyProfile.accountName,
        handle: readyProfile.handle,
        scopes: spec.scopes.map((s) => s.scope),
        connectedEmail: readyProfile.email,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not connect this account.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="oauth-oneclick-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0b1530] border border-slate-400/25 shadow-2xl overflow-hidden">
        {/* Clean Authorization Header */}
        <div className="px-6 py-4 bg-black/35 border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-sky-300" aria-hidden="true" />
            <div>
              <div
                id="oauth-oneclick-title"
                className="text-sm font-semibold text-white"
              >
                {spec.providerTitle}
              </div>
              <div className="text-[11px] text-slate-400">
                1-Step Account Authorization
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close authorization popup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Account Ready to Link (Zero Typing) */}
          <div className="p-4 rounded-xl bg-black/30 border border-white/15 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-400/20 border border-sky-400/40 text-sky-200 font-bold text-sm flex items-center justify-center shrink-0">
              {initials || spec.platform.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs text-sky-300 font-medium">
                {spec.platform} Account Ready to Link
              </div>
              <div className="text-sm font-semibold text-white truncate mt-0.5">
                {readyProfile.accountName}
              </div>
              <div className="text-xs font-mono text-slate-300 truncate">
                {readyProfile.handle}
                {readyProfile.email ? ` · ${readyProfile.email}` : ''}
              </div>
            </div>
          </div>

          {/* Requested Permissions Summary */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-200">
              Permissions included with this connection:
            </div>
            <div className="space-y-2">
              {spec.scopes.map((item) => (
                <div
                  key={item.scope}
                  className="p-2.5 rounded-xl bg-black/20 border border-white/10 flex items-start gap-2.5"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {item.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/25 flex items-start gap-2.5 text-[11px] text-emerald-100 leading-relaxed">
            <ShieldCheck
              className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              Strictly scoped to analytics reading and video scheduling only.
              Never accesses passwords or account security settings.
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border border-white/15 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm()}
              className="px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 text-xs font-semibold hover:bg-sky-300 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Connecting...' : 'Allow & Connect'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
