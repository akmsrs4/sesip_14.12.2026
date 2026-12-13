import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, AlertTriangle, X } from 'lucide-react';
import {
  FundTransfer,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Region,
  TransferDirection,
} from '../types';
import { DistrictSummary, RegionFinancialTotals } from '../utils/calculations';
import { getDistrictsForRegion } from '../utils/bdDistricts';
import { formatBDT, formatDateDMY, formatFriendlyError, generateSafeId, todayISO } from '../utils/format';

interface FundTransferModalProps {
  region: Region;
  totals: RegionFinancialTotals;
  districtSummaries: DistrictSummary[];
  initialDirection?: TransferDirection;
  lockedDistrict?: string;
  canTransferDistrictToRegion: boolean;
  canTransferRegionToCentral: boolean;
  onSubmit: (input: {
    direction: TransferDirection;
    fromDistrict?: string;
    transferNo: string;
    amount: number;
    transferDate: string;
    paymentMethod: PaymentMethod;
    note?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export const FundTransferModal: React.FC<FundTransferModalProps> = ({
  region,
  totals,
  districtSummaries,
  initialDirection,
  lockedDistrict,
  canTransferDistrictToRegion,
  canTransferRegionToCentral,
  onSubmit,
  onClose,
}) => {
  const defaultDir: TransferDirection =
    initialDirection &&
    ((initialDirection === 'district_to_region' && canTransferDistrictToRegion) ||
      (initialDirection === 'region_to_central' && canTransferRegionToCentral))
      ? initialDirection
      : canTransferDistrictToRegion
      ? 'district_to_region'
      : 'region_to_central';

  const districtOptions = useMemo(() => {
    const withCash = districtSummaries.filter((d) => d.districtCashBalance > 0).map((d) => d.district);
    return getDistrictsForRegion(region.id, [
      lockedDistrict,
      ...withCash,
      ...districtSummaries.map((d) => d.district),
    ]);
  }, [region.id, districtSummaries, lockedDistrict]);

  const defaultDistrict =
    lockedDistrict ||
    districtSummaries.find((d) => d.districtCashBalance > 0)?.district ||
    districtSummaries[0]?.district ||
    '';

  const [direction, setDirection] = useState<TransferDirection>(defaultDir);
  const [fromDistrict, setFromDistrict] = useState<string>(defaultDistrict);
  const [transferNo, setTransferNo] = useState<string>(
    `TRF-${region.code}-${generateSafeId('', 4).toUpperCase()}`
  );
  const [amount, setAmount] = useState<string>('');
  const [transferDate, setTransferDate] = useState<string>(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank');
  const [note, setNote] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedDistrictSummary = useMemo(
    () => districtSummaries.find((d) => d.district === fromDistrict),
    [districtSummaries, fromDistrict]
  );

  const availableCash =
    direction === 'district_to_region'
      ? selectedDistrictSummary?.districtCashBalance ?? 0
      : totals.regionCashBalance;

  const allowNegative = Boolean(region.allowNegativeBalance);
  const numericAmount = Number(amount) || 0;
  const isOverBalance = numericAmount > availableCash;

  const handleTransferAll = () => {
    if (availableCash > 0) {
      setAmount(String(availableCash));
      if (!note.trim()) {
        setNote(
          direction === 'district_to_region'
            ? `${fromDistrict} জেলার অবশিষ্ট সম্পূর্ণ নগদ অর্থ অঞ্চলে স্থানান্তর`
            : `${region.nameBn}-এর অবশিষ্ট সম্পূর্ণ নগদ অর্থ কেন্দ্রে প্রেরণ`
        );
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (direction === 'district_to_region' && !fromDistrict.trim()) {
      setError('কোন জেলা থেকে অর্থ স্থানান্তর হবে তা নির্বাচন করুন।');
      return;
    }
    if (!transferNo.trim()) {
      setError('রেফারেন্স / স্থানান্তর নম্বর দিন।');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('সঠিক অর্থের পরিমাণ লিখুন (০-এর বেশি)।');
      return;
    }
    if (!allowNegative && numericAmount > availableCash) {
      setError(
        `বর্তমান উপলব্ধ নগদ ব্যালেন্স (${formatBDT(availableCash)}) এর চেয়ে বেশি স্থানান্তর অনুমোদিত নয়।`
      );
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        direction,
        fromDistrict: direction === 'district_to_region' ? fromDistrict.trim() : undefined,
        transferNo: transferNo.trim(),
        amount: Math.round(numericAmount),
        transferDate,
        paymentMethod,
        note: note.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'অর্থ স্থানান্তর সংরক্ষণ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-lg max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 bg-white">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowRightLeft className="w-4 h-4 text-teal-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">তহবিল স্থানান্তর</h3>
              <p className="text-xs text-slate-500 truncate">
                {region.nameBn} · ৩-স্তর তহবিল প্রবাহ (জেলা → অঞ্চল → কেন্দ্র)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

          {/* Direction Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              স্থানান্তরের ধাপ
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {canTransferDistrictToRegion && (
                <button
                  type="button"
                  onClick={() => {
                    setDirection('district_to_region');
                    setAmount('');
                  }}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-medium text-left transition-colors cursor-pointer ${
                    direction === 'district_to_region'
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold">জেলা → অঞ্চল</p>
                  <p className="text-[11px] opacity-80">জেলার আদায়কৃত অর্থ অঞ্চলে জমা</p>
                </button>
              )}
              {canTransferRegionToCentral && (
                <button
                  type="button"
                  onClick={() => {
                    setDirection('region_to_central');
                    setAmount('');
                  }}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-medium text-left transition-colors cursor-pointer ${
                    direction === 'region_to_central'
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold">অঞ্চল → কেন্দ্র</p>
                  <p className="text-[11px] opacity-80">অঞ্চলের অর্থ কেন্দ্রীয় তহবিলে প্রেরণ</p>
                </button>
              )}
            </div>
          </div>

          {direction === 'district_to_region' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                প্রেরণকারী জেলা <span className="text-red-500">*</span>
              </label>
              <select
                value={fromDistrict}
                disabled={Boolean(lockedDistrict)}
                onChange={(e) => {
                  setFromDistrict(e.target.value);
                  setAmount('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none disabled:bg-slate-100"
              >
                <option value="">— উল্লেখ করা হয়নি / জেলা নির্বাচন করুন —</option>
                {districtOptions.map((d) => {
                  const ds = districtSummaries.find((x) => x.district === d);
                  return (
                    <option key={d} value={d}>
                      {d}
                      {ds ? ` (হাতে নগদ: ${formatBDT(ds.districtCashBalance)})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Available Balance Box + Transfer All Button */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-slate-500">
                {direction === 'district_to_region'
                  ? `${fromDistrict || 'নির্বাচিত জেলা'}-এর বর্তমান হাতে নগদ ব্যালেন্স`
                  : `${region.nameBn}-এর হাতে থাকা অঞ্চল ব্যালেন্স`}
              </p>
              <p
                className={`text-base font-bold font-mono-num ${
                  availableCash < 0
                    ? 'text-red-700'
                    : availableCash === 0
                    ? 'text-slate-600'
                    : 'text-emerald-800'
                }`}
              >
                {formatBDT(availableCash)}
              </p>
            </div>
            {availableCash > 0 && (
              <button
                type="button"
                onClick={handleTransferAll}
                className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                সব অর্থ ({formatBDT(availableCash)}) স্থানান্তর করুন
              </button>
            )}
          </div>

          {direction === 'region_to_central' && totals.districtsCashTotal > 0 && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              লক্ষ্য করুন: জেলার হাতে এখনো {formatBDT(totals.districtsCashTotal)} নগদ রয়েছে। জেলা থেকে অঞ্চলে স্থানান্তর করলে তা অঞ্চলের ব্যালেন্সে যোগ হবে।
            </p>
          )}

          {isOverBalance && numericAmount > 0 && allowNegative && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                সতর্কতা: উপলব্ধ নগদ ব্যালেন্সের চেয়ে বেশি স্থানান্তর করলে ব্যালেন্স ঋণাত্মক (Negative) হয়ে যাবে।
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                স্থানান্তরের পরিমাণ (৳) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="যেমন: 10000"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                রেফারেন্স / চালান নম্বর <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={transferNo}
                onChange={(e) => setTransferNo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                স্থানান্তরের তারিখ <span className="text-red-500">*</span>{' '}
                <span className="font-mono-num text-[11px] font-normal text-slate-500">({formatDateDMY(transferDate)})</span>
              </label>
              <input
                type="date"
                required
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                মাধ্যম
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none bg-white"
              >
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              মন্তব্য / ব্যাংক বিবরণ (ঐচ্ছিক)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ব্যাংক ট্রান্সফার বা হস্তান্তর সংক্রান্ত নোট"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          </div>

          <div className="shrink-0 flex items-center justify-end gap-2.5 px-4 py-3.5 sm:px-6 border-t border-slate-200 bg-slate-50/80">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-lg bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'অর্থ স্থানান্তর নিশ্চিত করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
