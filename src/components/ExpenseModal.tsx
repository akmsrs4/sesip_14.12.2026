import React, { useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { EXPENSE_CATEGORY_LABELS, ExpenseCategory, ExpenseEntry, ExpenseScope } from '../types';
import { DistrictSummary } from '../utils/calculations';
import { getDistrictsForRegion } from '../utils/bdDistricts';
import {
  formatBDT,
  formatDateDMY,
  formatFriendlyError,
  generateSafeId,
  todayISO,
  toSafeInt,
} from '../utils/format';

interface ExpenseModalProps {
  regionId?: string;
  regionName: string;
  regionCashBalance: number;
  districtSummaries: DistrictSummary[];
  allowNegativeBalance: boolean;
  lockedDistrict?: string;
  canRecordRegionScope: boolean;
  onSave: (input: {
    scope: ExpenseScope;
    district?: string;
    voucherNo: string;
    category: ExpenseCategory;
    title: string;
    amount: number;
    expenseDate: string;
    paidTo?: string;
    note?: string;
  }) => Promise<ExpenseEntry>;
  onClose: () => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  regionId,
  regionName,
  regionCashBalance,
  districtSummaries,
  allowNegativeBalance,
  lockedDistrict,
  canRecordRegionScope,
  onSave,
  onClose,
}) => {
  const defaultScope: ExpenseScope = canRecordRegionScope ? 'region' : 'district';
  const defaultDistrict =
    lockedDistrict ||
    districtSummaries.find((d) => d.districtCashBalance > 0)?.district ||
    districtSummaries[0]?.district ||
    '';

  const [scope, setScope] = useState<ExpenseScope>(defaultScope);
  const [district, setDistrict] = useState<string>(defaultDistrict);
  const [voucherNo, setVoucherNo] = useState(`VCH-${generateSafeId('', 5).toUpperCase()}`);
  const [category, setCategory] = useState<ExpenseCategory>('lawyer_fee');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayISO());
  const [paidTo, setPaidTo] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const districtOptions = useMemo(
    () =>
      getDistrictsForRegion(regionId, [
        lockedDistrict,
        ...districtSummaries.map((d) => d.district),
      ]),
    [regionId, districtSummaries, lockedDistrict]
  );

  const selectedDistrictSummary = useMemo(
    () => districtSummaries.find((d) => d.district === district),
    [districtSummaries, district]
  );

  const availableBalance =
    scope === 'district'
      ? selectedDistrictSummary?.districtCashBalance ?? 0
      : regionCashBalance;

  const amtNum = toSafeInt(amount, 0, 50000000);
  const isOverBalance = amtNum > availableBalance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (scope === 'district' && !district.trim()) {
      setError('জেলা পর্যায়ের ব্যয়ের জন্য জেলা নির্বাচন করুন।');
      return;
    }
    if (!title.trim()) {
      setError('খরচের বিবরণ লিখুন।');
      return;
    }
    if (amtNum <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    if (!allowNegativeBalance && amtNum > availableBalance) {
      const scopeLabel =
        scope === 'district' ? `${district} জেলা তহবিল` : 'অঞ্চল তহবিল';
      setError(
        `${scopeLabel}-এর বর্তমান নগদ ব্যালেন্স (${formatBDT(availableBalance)}) এর চেয়ে বেশি খরচ অনুমোদিত নয়।`
      );
      return;
    }

    setSaving(true);
    try {
      await onSave({
        scope,
        district: scope === 'district' ? district.trim() : undefined,
        voucherNo: voucherNo.trim(),
        category,
        title: title.trim(),
        amount: amtNum,
        expenseDate,
        paidTo: paidTo.trim(),
        note: note.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'খরচ সংরক্ষণ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-lg max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 bg-white">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">মামলা ও অফিস ব্যয় এন্ট্রি</h3>
            <p className="text-xs text-slate-500 truncate">
              {regionName} · {scope === 'district' ? `${district || 'জেলা'} তহবিল` : 'অঞ্চল তহবিল'} ব্যালেন্স:{' '}
              <span
                className={`font-mono-num font-semibold ${
                  availableBalance < 0 ? 'text-red-700' : 'text-teal-700'
                }`}
              >
                {formatBDT(availableBalance)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

          {/* 3-Tier Expense Scope */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ব্যয়ের স্তর (খাত)</label>
              <select
                value={scope}
                disabled={!canRecordRegionScope}
                onChange={(e) => setScope(e.target.value as ExpenseScope)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 focus:border-teal-600 focus:outline-none"
              >
                {canRecordRegionScope && <option value="region">অঞ্চল পর্যায়ের ব্যয়</option>}
                <option value="district">জেলা পর্যায়ের ব্যয়</option>
              </select>
            </div>

            {scope === 'district' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  সংশ্লিষ্ট জেলা <span className="text-red-600">*</span>
                </label>
                <select
                  value={district}
                  disabled={Boolean(lockedDistrict)}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 focus:border-teal-600 focus:outline-none"
                >
                  <option value="">— উল্লেখ করা হয়নি / জেলা নির্বাচন করুন —</option>
                  {districtOptions.map((d) => {
                    const ds = districtSummaries.find((x) => x.district === d);
                    return (
                      <option key={d} value={d}>
                        {d}
                        {ds ? ` (${formatBDT(ds.districtCashBalance)})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
          </div>

          {isOverBalance && amtNum > 0 && allowNegativeBalance && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                নেগেটিভ ব্যালেন্স অনুমোদিত রয়েছে — এই ব্যয় লিপিবদ্ধ করলে তহবিল ব্যালেন্স ঋণাত্মক হবে।
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">খাতের ধরন</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ভাউচার নম্বর</label>
              <input
                type="text"
                required
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ব্যয়ের বিবরণ <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: হাইকোর্ট রিট শুনানি ও আইনজীবী সম্মানী"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                খরচের পরিমাণ (টাকা) <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                তারিখ <span className="font-mono-num text-[11px] font-normal text-slate-500">({formatDateDMY(expenseDate)})</span>
              </label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">গ্রহণকারী / প্রাপক</label>
                <input
                  type="text"
                  value={paidTo}
                  onChange={(e) => setPaidTo(e.target.value)}
                  placeholder="ব্যক্তি বা প্রতিষ্ঠানের নাম"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">মন্তব্য</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-6">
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
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'ব্যয় লিপিবদ্ধ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
