import React, { useMemo, useState } from 'react';
import { Ban, Check, Copy, Link2, RefreshCw, Search, X } from 'lucide-react';
import { CentralReportToken } from '../types';
import { formatBDT, formatDateTimeBn } from '../utils/format';

interface CentralReportTokensModalProps {
  tokens: CentralReportToken[];
  loading: boolean;
  canRevoke: boolean;
  onRefresh: () => Promise<void>;
  onRevoke: (tokenId: string) => Promise<void>;
  onClose: () => void;
}

export const CentralReportTokensModal: React.FC<CentralReportTokensModalProps> = ({
  tokens,
  loading,
  canRevoke,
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
        t.title.toLowerCase().includes(q) ||
        (t.recipientNote || '').toLowerCase().includes(q) ||
        t.createdByName.toLowerCase().includes(q)
    );
  }, [tokens, search]);

  const getTokenState = (t: CentralReportToken): 'active' | 'revoked' | 'expired' => {
    if (t.revoked) return 'revoked';
    const exp =
      t.expiresAt && typeof t.expiresAt === 'object' && 'toDate' in t.expiresAt
        ? (t.expiresAt as { toDate: () => Date }).toDate().getTime()
        : 0;
    return exp > Date.now() ? 'active' : 'expired';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl max-h-[calc(100dvh-1rem)] sm:max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 truncate">
                কেন্দ্রীয় হোয়াটসঅ্যাপ রিপোর্ট লিংক তালিকা
              </h3>
              <p className="text-xs text-slate-500 truncate">
                শেয়ার করা যেকোনো কেন্দ্রীয় রিপোর্ট লিংক মেয়াদ শেষ হওয়ার আগেই বাতিল করতে পারেন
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

        <div className="shrink-0 p-3 sm:p-4 border-b border-slate-100 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="শিরোনাম, নোট বা প্রস্তুতকারীর নাম দিয়ে খুঁজুন..."
              className="w-full min-h-[38px] rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2.5">
          {loading ? (
            <p className="text-center text-xs text-slate-500 py-8">লিংক তালিকা লোড হচ্ছে...</p>
          ) : filtered.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">
              কোনো কেন্দ্রীয় হোয়াটসঅ্যাপ লিংক পাওয়া যায়নি।
            </p>
          ) : (
            filtered.map((t) => {
              const state = getTokenState(t);
              const url = `${window.location.origin}/?centralReport=${encodeURIComponent(t.tokenId)}`;
              return (
                <div
                  key={t.tokenId}
                  className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{t.title}</span>
                      {state === 'active' && (
                        <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          সক্রিয় ({t.durationHours} ঘণ্টা)
                        </span>
                      )}
                      {state === 'revoked' && (
                        <span className="rounded bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] font-medium text-red-700">
                          বাতিলকৃত
                        </span>
                      )}
                      {state === 'expired' && (
                        <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          মেয়াদ শেষ
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 font-mono-num">
                      তৈরি: {formatDateTimeBn(t.createdAt)} · মেয়াদ শেষ: {formatDateTimeBn(t.expiresAt)}
                      {t.recipientNote ? ` · নোট: ${t.recipientNote}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      প্রস্তুতকারী: {t.createdByName} · নিট ব্যালেন্স:{' '}
                      <span className="font-mono-num font-semibold">
                        {formatBDT(t.centralNetBalance)}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {state === 'active' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(url);
                            setCopiedId(t.tokenId);
                            setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {copiedId === t.tokenId ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedId === t.tokenId ? 'কপি' : 'লিংক কপি'}</span>
                        </button>
                        {canRevoke && (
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
                            <Ban className="w-3.5 h-3.5" />
                            <span>{revokingId === t.tokenId ? 'বাতিল হচ্ছে...' : 'লিংক বাতিল'}</span>
                          </button>
                        )}
                      </>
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
