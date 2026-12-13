import React, { useState } from 'react';
import { X } from 'lucide-react';
import { InstallmentCycle } from '../types';
import { formatDateDMY, formatFriendlyError, todayISO, toSafeInt } from '../utils/format';

interface CycleModalProps {
  regionName: string;
  initialCycle: InstallmentCycle | null;
  onSave: (input: {
    id?: string;
    title: string;
    amountPerMember: number;
    dueDate: string;
    description?: string;
    isActive: boolean;
  }) => Promise<void>;
  onClose: () => void;
}

export const CycleModal: React.FC<CycleModalProps> = ({
  regionName,
  initialCycle,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState(initialCycle?.title || '');
  const [amountPerMember, setAmountPerMember] = useState(
    String(initialCycle?.amountPerMember || 2000)
  );
  const [dueDate, setDueDate] = useState(initialCycle?.dueDate || todayISO());
  const [description, setDescription] = useState(initialCycle?.description || '');
  const [isActive, setIsActive] = useState(initialCycle?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('কিস্তির শিরোনাম লিখুন (যেমন: ১ম কিস্তি — মামলা পরিচালনা)।');
      return;
    }
    const amt = toSafeInt(amountPerMember, 0, 1000000);
    if (amt <= 0) {
      setError('সদস্য প্রতি সমহারে নির্ধারিত টাকার অঙ্ক দিন।');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: initialCycle?.id,
        title: title.trim(),
        amountPerMember: amt,
        dueDate,
        description: description.trim(),
        isActive,
      });
      onClose();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'সংরক্ষণ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-md max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">
              {initialCycle ? 'কিস্তি চক্র সংশোধন' : 'নতুন সমহার কিস্তি নির্ধারণ'}
            </h3>
            <p className="text-xs text-slate-500 truncate">{regionName}</p>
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
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                কিস্তির শিরোনাম <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="যেমন: ১ম কিস্তি — মামলা ফাইলিং ও শুনানি"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  সদস্য প্রতি সমহার (৳)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={amountPerMember}
                  onChange={(e) => setAmountPerMember(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  শেষ তারিখ <span className="font-mono-num text-[11px] font-normal text-slate-500">({formatDateDMY(dueDate)})</span>
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">বিবরণ (ঐচ্ছিক)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="কিস্তি সংক্রান্ত সিদ্ধান্ত বা নোট"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>সক্রিয় কিস্তি (সকল সক্রিয় সদস্যের প্রাপ্যে যুক্ত থাকবে)</span>
            </label>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-3 border-t border-slate-200 px-4 sm:px-6 py-3.5 bg-slate-50/70">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
