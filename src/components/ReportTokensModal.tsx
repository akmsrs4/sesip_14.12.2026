import React, { useMemo, useState } from 'react';
import { Ban, Check, Copy, Link2, RefreshCw, Search, X } from 'lucide-react';
import { Region, ReportToken } from '../types';
import { formatBDT, formatDateTimeBn } from '../utils/format';

interface ReportTokensModalProps {
  region: Region;
  tokens: ReportToken[];
  loading: boolean;
  canRevoke: boolean;
  currentUid?: string;
  onRefresh: () => Promise<void>;
  onRevoke: (tokenId: string) => Promise<void>;
  onClose: () => void;
}

export const ReportTokensModal: React.FC<ReportTokensModalProps> = ({
  region,
  tokens,
  loading,
  canRevoke,
  currentUid,
  onRefresh,
  onRevoke,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tokens;
    return tokens.filter(
      (t) =>
        t.memberName.toLowerCase().includes(q) ||
        t.maskedMobile.includes(q) ||
        (t.district || '').toLowerCase().includes(q)
    );
  }, [tokens, search]);

  const getTokenState = (t: ReportToken): 'active' | 'revoked' | 'expired' => {
    if (t.revoked) return 'revoked';
    const exp =
      t.expiresAt && typeof t.expiresAt === 'object' && 'toDate' in t.expiresAt
        ? (t.expiresAt as { toDate: () => Date }).toDate().getTime()
        : 0;
    return exp > Date.now() ? 'active' : 'expired';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[88dvh] overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="w-4 h-4 text-teal-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 truncate">
                প্রেরিত হোয়াটসঅ্যাপ রিপোর্ট লিংক ব্যবস্থাপনা
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {region.nameBn} · প্রেরিত লিংকের মেয়াদ ও তাৎক্ষণিক বাতিল নিয়ন্ত্রণ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="shrink-0 p-3 sm:p-4 border-b border-slate-100 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="সদস্যের নাম বা জেলা দিয়ে খুঁজুন..."
              className="w-full min-h-[38px] rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2.5">
          {loading ? (
            <p className="text-center text-xs text-slate-500 py-8">তালিকা লোড হচ্ছে...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">
              এই অঞ্চলের জন্য কোনো হোয়াটসঅ্যাপ রিপোর্ট লিংক পাওয়া যায়নি।
            </p>
          ) : (
            filtered.map((t) => {
              const st = getTokenState(t);
              const url = `${window.location.origin}/?report=${encodeURIComponent(t.tokenId)}`;
              return (
                <div
                  key={t.tokenId}
                  className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-slate-900">{t.memberName}</p>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          st === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : st === 'revoked'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {st === 'active' ? 'সক্রিয়' : st === 'revoked' ? 'বাতিলকৃত' : 'মেয়াদ শেষ'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {t.district || '—'} · {t.maskedMobile} · জমা: {formatBDT(t.totalPaid)} · বকেয়া:{' '}
                      {formatBDT(t.balanceDue)}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      মেয়াদ শেষ: {formatDateTimeBn(t.expiresAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {st === 'active' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(url);
                          setCopiedId(t.tokenId);
                          setTimeout(() => setCopiedId(null), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {copiedId === t.tokenId ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === t.tokenId ? 'কপি হয়েছে' : 'লিংক কপি'}</span>
                      </button>
                    )}

                    {st === 'active' && (canRevoke || (Boolean(currentUid) && t.createdByUid === currentUid)) && (
                      <button
                        type="button"
                        disabled={revokingId === t.tokenId}
                        onClick={async () => {
                          setRevokingId(t.tokenId);
                          try {
                            await onRevoke(t.tokenId);
                          } finally {
                            setRevokingId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                        <span>{revokingId === t.tokenId ? 'বাতিল হচ্ছে...' : 'লিংক বাতিল করুন'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
