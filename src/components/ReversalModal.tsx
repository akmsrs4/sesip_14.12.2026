import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { formatBDT, formatFriendlyError } from '../utils/format';

interface ReversalModalProps {
  mode: 'payment' | 'expense' | 'transfer';
  title: string;
  refNo: string;
  amount: number;
  subInfo?: string;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}

export const ReversalModal: React.FC<ReversalModalProps> = ({
  mode,
  title,
  refNo,
  amount,
  subInfo,
  onConfirm,
  onClose,
}) => {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError('অনুগ্রহ করে ন্যূনতম ৩ অক্ষরের স্পষ্ট কারণ উল্লেখ করুন।');
      return;
    }
    setSaving(true);
    try {
      await onConfirm(trimmed);
      onClose();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'সংশোধন/রিভার্সাল সম্পন্ন করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  const heading =
    mode === 'payment'
      ? 'জমা এন্ট্রি রিভার্সাল'
      : mode === 'transfer'
      ? 'তহবিল স্থানান্তর বাতিল'
      : 'খরচের ভাউচার বাতিল';

  const refLabel =
    mode === 'payment' ? 'রসিদ নং:' : mode === 'transfer' ? 'চালান/রেফারেন্স নং:' : 'ভাউচার নং:';

  const reasonLabel =
    mode === 'payment'
      ? 'রিভার্সালের কারণ'
      : mode === 'transfer'
      ? 'স্থানান্তর বাতিলের কারণ'
      : 'ভাউচার বাতিলের কারণ';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-md max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900">{heading}</h3>
              <p className="text-xs text-slate-500 truncate">অডিট লগ ও লেজার সংরক্ষণের জন্য কারণ লিখুন</p>
            </div>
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

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 truncate">{title}</span>
                <span className="font-mono-num font-bold text-amber-800 shrink-0">
                  {formatBDT(amount)}
                </span>
              </div>
              <p className="text-slate-600 font-mono-num">
                {refLabel} {refNo}
              </p>
              {subInfo && <p className="text-slate-500">{subInfo}</p>}
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {reasonLabel} <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={3}
                required
                maxLength={280}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="সংশোধন বা বাতিলের স্পষ্ট কারণ উল্লেখ করুন"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-3 border-t border-slate-200 px-4 sm:px-6 py-3.5 bg-slate-50/70">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              ফিরে যান
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-lg bg-amber-600 px-4 py-2 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'বাতিল নিশ্চিত করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
