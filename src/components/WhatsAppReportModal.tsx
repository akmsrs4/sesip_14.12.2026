import React, { useState } from 'react';
import { Check, Clock, Copy, MessageCircle, X } from 'lucide-react';
import { Region } from '../types';
import { MemberFinancialSummary } from '../utils/calculations';
import { formatBDT, formatFriendlyError, toWhatsAppNumber } from '../utils/format';

interface WhatsAppReportModalProps {
  region: Region;
  summary: MemberFinancialSummary;
  isSandbox: boolean;
  onCreateToken: (durationHours: number) => Promise<string>;
  onClose: () => void;
}

export const WhatsAppReportModal: React.FC<WhatsAppReportModalProps> = ({
  region,
  summary,
  isSandbox,
  onCreateToken,
  onClose,
}) => {
  const [hours, setHours] = useState<number>(region.defaultTokenHours || 24);
  const [customHours, setCustomHours] = useState<string>(String(region.defaultTokenHours || 24));
  const [generatedUrl, setGeneratedUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const { member, totalRequired, totalPaid, balanceDue } = summary;
  const targetPhone = toWhatsAppNumber(member.whatsappMobile || member.mobile);

  const buildMessage = (link: string) => {
    return [
      `আসসালামু আলাইকুম ${member.name},`,
      `সেসিপ (SESIP) জনবল কল্যাণ সমিতি — ${region.nameBn}`,
      ``,
      `আপনার মামলার কিস্তি ও জমার সর্বশেষ বিবরণী দেখতে নিচের নিরাপদ লিংকে ক্লিক করুন।`,
      `(নিরাপত্তার স্বার্থে লিংকটি আগামী ${hours} ঘণ্টা পর স্বয়ংক্রিয়ভাবে অকার্যকর হয়ে যাবে):`,
      link,
    ].join('\n');
  };

  const handleGenerate = async () => {
    setError('');
    const parsed = Number(customHours);
    const effectiveHours = Number.isFinite(parsed) && parsed > 0
      ? Math.max(0.5, Math.min(720, parsed))
      : hours;
    setHours(effectiveHours);
    setCustomHours(String(effectiveHours));
    setLoading(true);
    try {
      const tokenId = await onCreateToken(effectiveHours);
      const url = `${window.location.origin}/?report=${encodeURIComponent(tokenId)}`;
      setGeneratedUrl(url);
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'রিপোর্ট লিংক তৈরি করা যায়নি।'));
    } finally {
      setLoading(false);
    }
  };

  const whatsappHref = generatedUrl
    ? `https://wa.me/${targetPhone}?text=${encodeURIComponent(buildMessage(generatedUrl))}`
    : '#';

  const handleCopy = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(buildMessage(generatedUrl));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-lg max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">
              হোয়াটসঅ্যাপে মেয়াদোত্তীর্ণ রিপোর্ট পাঠান
            </h3>
            <p className="text-xs text-slate-500 truncate">
              {member.name} · <span className="font-mono-num">{member.whatsappMobile || member.mobile}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {isSandbox && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
              ডেমো প্রিভিউ মোডে তৈরি লিংক শুধু পরীক্ষামূলক প্রদর্শনের জন্য; প্রকৃত লিংক পাঠাতে লগইন করুন।
            </div>
          )}

          {/* Member Summary Strip */}
          <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center">
            <div>
              <p className="text-[11px] text-slate-500">মোট নির্ধারিত</p>
              <p className="text-sm font-semibold font-mono-num text-slate-900">{formatBDT(totalRequired)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">মোট জমা</p>
              <p className="text-sm font-semibold font-mono-num text-emerald-700">{formatBDT(totalPaid)}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">বকেয়া</p>
              <p className="text-sm font-semibold font-mono-num text-red-700">{formatBDT(balanceDue)}</p>
            </div>
          </div>

          {/* Duration Picker */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              লিংকের মেয়াদ নির্ধারণ করুন (মেয়াদ শেষে অটোমেটিক নষ্ট হবে)
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {[1, 6, 12, 24, 48].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setHours(h);
                    setCustomHours(String(h));
                    setGeneratedUrl('');
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    Number(customHours) === h
                      ? 'border-teal-700 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {h} ঘণ্টা
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={720}
                  step="any"
                  value={customHours}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomHours(val);
                    const n = Number(val);
                    if (Number.isFinite(n) && n >= 0.5 && n <= 720) {
                      setHours(n);
                    }
                    setGeneratedUrl('');
                  }}
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num focus:border-teal-600 focus:outline-none"
                />
                <span className="text-xs text-slate-500">ঘণ্টা</span>
              </div>
            </div>
          </div>

          {!generatedUrl ? (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 py-2.5 px-4 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              <span>{loading ? 'নিরাপদ লিংক তৈরি হচ্ছে...' : 'মেয়াদোত্তীর্ণ রিপোর্ট লিংক তৈরি করুন'}</span>
            </button>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <p className="text-xs font-medium text-emerald-900 mb-1.5">
                  মেয়াদোত্তীর্ণ মেসেজ প্রস্তুত ({hours} ঘণ্টার জন্য সক্রিয়):
                </p>
                <pre className="whitespace-pre-wrap text-xs text-slate-700 font-sans leading-relaxed bg-white rounded-lg border border-emerald-200 p-2.5">
                  {buildMessage(generatedUrl)}
                </pre>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 px-4 text-sm font-medium text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>হোয়াটসঅ্যাপে পাঠান</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2.5 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'কপি হয়েছে' : 'কপি করুন'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
