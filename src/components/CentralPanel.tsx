import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Building2,
  Download,
  ExternalLink,
  Landmark,
  Link2,
  MessageCircle,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  CENTRAL_CATEGORY_LABELS,
  CentralCategory,
  CentralEntry,
  CentralEntryType,
  CentralSettings,
  ExpenseEntry,
  FundTransfer,
  InstallmentCycle,
  Member,
  PAYMENT_METHOD_LABELS,
  PaymentEntry,
  PaymentMethod,
  Region,
} from '../types';
import { computeCentralSummary, DateRangeFilter, isWithinDateRange } from '../utils/calculations';
import { formatBDT, formatDateDMY, formatFriendlyError, generateSafeId, todayISO } from '../utils/format';

interface CentralPanelProps {
  regions: Region[];
  dataByRegion: Record<
    string,
    {
      members: Member[];
      cycles: InstallmentCycle[];
      payments: PaymentEntry[];
      expenses: ExpenseEntry[];
      fundTransfers: FundTransfer[];
    }
  >;
  centralEntries: CentralEntry[];
  centralSettings: CentralSettings;
  isSuperAdmin: boolean;
  canWriteCentral: boolean;
  canExportReports: boolean;
  onRefreshAllRegions: () => Promise<void>;
  onSelectRegion: (regionId: string) => void;
  onRecordCentralEntry: (input: {
    entryType: CentralEntryType;
    category: CentralCategory;
    voucherNo: string;
    title: string;
    amount: number;
    entryDate: string;
    targetArea?: string;
    partyName?: string;
    paymentMethod?: PaymentMethod;
    note?: string;
  }) => Promise<void>;
  onReverseCentralEntry: (entry: CentralEntry, reason: string) => Promise<void>;
  onToggleCentralNegativeBalance: (nextVal: boolean) => Promise<void>;
  onOpenWhatsAppShare?: (currentDateRange: DateRangeFilter) => void;
  onOpenShareTokens?: () => void;
}

const INCOME_CATEGORIES: CentralCategory[] = ['direct_donation', 'special_fund', 'bank_interest', 'other'];
const EXPENSE_CATEGORIES: CentralCategory[] = [
  'lawyer_fee',
  'court_fee',
  'documentation',
  'travel',
  'office',
  'central_event',
  'district_support',
  'other',
];

export const CentralPanel: React.FC<CentralPanelProps> = ({
  regions,
  dataByRegion,
  centralEntries,
  centralSettings,
  isSuperAdmin,
  canWriteCentral,
  canExportReports,
  onRefreshAllRegions,
  onSelectRegion,
  onRecordCentralEntry,
  onReverseCentralEntry,
  onToggleCentralNegativeBalance,
  onOpenWhatsAppShare,
  onOpenShareTokens,
}) => {
  const [viewMode, setViewMode] = useState<'overview' | 'ledger'>('overview');
  const [dateRange, setDateRange] = useState<DateRangeFilter>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | CentralEntryType>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | CentralCategory>('all');
  const [refreshing, setRefreshing] = useState(false);

  // Entry modal state
  const [modalType, setModalType] = useState<CentralEntryType | null>(null);
  const [category, setCategory] = useState<CentralCategory>('lawyer_fee');
  const [voucherNo, setVoucherNo] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(todayISO());
  const [targetArea, setTargetArea] = useState('');
  const [partyName, setPartyName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Reversal modal state
  const [reversingEntry, setReversingEntry] = useState<CentralEntry | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [togglingNeg, setTogglingNeg] = useState(false);

  const summary = useMemo(
    () => computeCentralSummary(regions, dataByRegion, centralEntries, dateRange),
    [regions, dataByRegion, centralEntries, dateRange]
  );

  // Unfiltered balance for strict overdraft validation
  const liveCentralSummary = useMemo(
    () => computeCentralSummary(regions, dataByRegion, centralEntries),
    [regions, dataByRegion, centralEntries]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return centralEntries.filter((e) => {
      if (!isWithinDateRange(e.entryDate, dateRange)) return false;
      if (filterType !== 'all' && e.entryType !== filterType) return false;
      if (filterCategory !== 'all' && e.category !== filterCategory) return false;
      if (q) {
        const hay = `${e.title} ${e.voucherNo} ${e.targetArea || ''} ${e.partyName || ''} ${e.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [centralEntries, dateRange, filterType, filterCategory, searchQuery]);

  const openModal = (type: CentralEntryType) => {
    setModalType(type);
    setCategory(type === 'income' ? 'direct_donation' : 'lawyer_fee');
    setVoucherNo(`CNT-${generateSafeId('', 5).toUpperCase()}`);
    setTitle('');
    setAmount('');
    setEntryDate(todayISO());
    setTargetArea('কেন্দ্রীয় / হাইকোর্ট');
    setPartyName('');
    setPaymentMethod('bank');
    setNote('');
    setFormError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalType) return;
    setFormError('');
    const num = Number(amount);
    if (!title.trim() || !voucherNo.trim() || !Number.isFinite(num) || num <= 0) {
      setFormError('শিরোনাম, ভাউচার/রেফারেন্স নম্বর ও সঠিক পরিমাণ লিখুন।');
      return;
    }
    if (
      modalType === 'expense' &&
      !centralSettings.allowNegativeBalance &&
      num > liveCentralSummary.centralNetBalance
    ) {
      setFormError(
        `কেন্দ্রীয় তহবিল ব্যালেন্স (${formatBDT(liveCentralSummary.centralNetBalance)}) এর চেয়ে বেশি ব্যয় অনুমোদিত নয়।`
      );
      return;
    }
    setSaving(true);
    try {
      await onRecordCentralEntry({
        entryType: modalType,
        category,
        voucherNo: voucherNo.trim(),
        title: title.trim(),
        amount: Math.round(num),
        entryDate,
        targetArea: targetArea.trim(),
        partyName: partyName.trim(),
        paymentMethod,
        note: note.trim(),
      });
      setModalType(null);
    } catch (err: unknown) {
      setFormError(formatFriendlyError(err, 'কেন্দ্রীয় লেনদেন সংরক্ষণ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshAllRegions();
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportCSV = () => {
    const header = [
      'অঞ্চল/অফিস',
      'কোড',
      'সদস্য সংখ্যা',
      'মোট আদায় (৳)',
      'মোট বকেয়া (৳)',
      'জেলা পর্যায়ে ব্যয় (৳)',
      'অঞ্চল পর্যায়ে ব্যয় (৳)',
      'জেলার হাতে নগদ (৳)',
      'অঞ্চলের হাতে নগদ (৳)',
      'কেন্দ্রে প্রেরিত (৳)',
    ];
    const rows = summary.regionBreakdown.map((r) => [
      r.regionNameBn,
      r.code,
      r.memberCount,
      r.totalCollected,
      r.totalDue,
      r.districtExpensesTotal,
      r.regionExpensesTotal,
      r.districtsCashTotal,
      r.regionCashBalance,
      r.transferredRegionToCentralTotal,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sesip-central-report-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              কেন্দ্রীয় তহবিল ও সারাদেশের সমন্বয় প্যানেল
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              সকল অঞ্চল থেকে কেন্দ্রে প্রাপ্ত অর্থ, কেন্দ্রের সরাসরি জমা ও বিভিন্ন জায়গার ব্যয় হিসাব
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'রিফ্রেশ হচ্ছে...' : 'সব অঞ্চল আপডেট'}</span>
          </button>

          {canWriteCentral && (
            <>
              <button
                type="button"
                onClick={() => openModal('income')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
              >
                <ArrowDownCircle className="w-3.5 h-3.5" />
                <span>+ কেন্দ্রে সরাসরি জমা</span>
              </button>
              <button
                type="button"
                onClick={() => openModal('expense')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-amber-700 cursor-pointer"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>- কেন্দ্রীয় / এলাকা ব্যয়</span>
              </button>
            </>
          )}

          {canExportReports && (
            <>
              {onOpenWhatsAppShare && (
                <button
                  type="button"
                  onClick={() => onOpenWhatsAppShare(dateRange)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer no-print"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>হোয়াটসঅ্যাপ শেয়ার</span>
                </button>
              )}
              {onOpenShareTokens && (
                <button
                  type="button"
                  onClick={onOpenShareTokens}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer no-print"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>সক্রিয় লিংক</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer no-print"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV রিপোর্ট</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer no-print"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>প্রিন্ট</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Central KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">অঞ্চলসমূহ থেকে কেন্দ্রে প্রাপ্ত</p>
          <p className="text-xl font-bold font-mono-num text-teal-800 mt-1">
            {formatBDT(summary.receivedFromRegions)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">কেন্দ্রের সরাসরি জমা / অনুদান</p>
          <p className="text-xl font-bold font-mono-num text-emerald-700 mt-1">
            {formatBDT(summary.centralDirectIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">কেন্দ্রের মোট ব্যয় (সকল খাত)</p>
          <p className="text-xl font-bold font-mono-num text-amber-700 mt-1">
            {formatBDT(summary.centralExpenses)}
          </p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            summary.centralNetBalance < 0
              ? 'border-red-300 bg-red-50'
              : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <p className="text-xs text-slate-600">কেন্দ্রীয় নিট তহবিল ব্যালেন্স</p>
          <p
            className={`text-xl font-bold font-mono-num mt-1 ${
              summary.centralNetBalance < 0 ? 'text-red-700' : 'text-emerald-900'
            }`}
          >
            {formatBDT(summary.centralNetBalance)}
          </p>
          {summary.centralNetBalance < 0 && (
            <span className="inline-block mt-1 rounded bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-700">
              ঋণাত্মক (Negative) ব্যালেন্স
            </span>
          )}
        </div>
      </div>

      {/* Nationwide Consolidated Summary + SuperAdmin Negative Balance Control */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-700 mb-3">
            সারাদেশের ৩-স্তর নগদ স্থিতি (সকল অঞ্চল + জেলা + কেন্দ্র)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-slate-500">সারাদেশে মোট আদায়</p>
              <p className="font-mono-num font-bold text-slate-900 text-sm mt-0.5">
                {formatBDT(summary.totalCountryCollected)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-slate-500">জেলার হাতে থাকা নগদ</p>
              <p className="font-mono-num font-bold text-slate-900 text-sm mt-0.5">
                {formatBDT(summary.totalDistrictsCashHeld)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-slate-500">অঞ্চলের হাতে থাকা নগদ</p>
              <p className="font-mono-num font-bold text-slate-900 text-sm mt-0.5">
                {formatBDT(summary.totalRegionsCashHeld)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
              <p className="text-slate-500">সারাদেশে মোট বকেয়া</p>
              <p className="font-mono-num font-bold text-red-700 text-sm mt-0.5">
                {formatBDT(summary.totalCountryDue)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                কেন্দ্রীয় নেগেটিভ ব্যালেন্স নিয়ন্ত্রণ
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                  centralSettings.allowNegativeBalance
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {centralSettings.allowNegativeBalance ? 'চালু' : 'বন্ধ (নিরাপদ)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
              চালু থাকলে কেন্দ্রীয় তহবিল শূন্য হওয়ার পরও জরুরি কেন্দ্রীয় ব্যয় লিপিবদ্ধ করা যাবে।
            </p>
          </div>

          {isSuperAdmin && (
            <button
              type="button"
              disabled={togglingNeg}
              onClick={async () => {
                setTogglingNeg(true);
                try {
                  await onToggleCentralNegativeBalance(!centralSettings.allowNegativeBalance);
                } finally {
                  setTogglingNeg(false);
                }
              }}
              className={`mt-3 w-full rounded-lg border py-2 text-xs font-medium transition-colors cursor-pointer ${
                centralSettings.allowNegativeBalance
                  ? 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              {togglingNeg
                ? 'আপডেট হচ্ছে...'
                : centralSettings.allowNegativeBalance
                ? 'নেগেটিভ ব্যালেন্স বন্ধ করুন'
                : 'নেগেটিভ ব্যালেন্স চালু করুন'}
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation & Date Range Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('overview')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'overview'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            সকল অঞ্চলের তহবিল হিসাব ({summary.regionBreakdown.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ledger')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'ledger'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            কেন্দ্রীয় জমা ও ব্যয়ের খতিয়ান ({centralEntries.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">সময়সীমা:</span>
          <input
            type="date"
            value={dateRange.start || ''}
            onChange={(e) => setDateRange((prev) => ({ ...prev, start: e.target.value || undefined }))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-num text-xs"
          />
          <span className="text-slate-400">থেকে</span>
          <input
            type="date"
            value={dateRange.end || ''}
            onChange={(e) => setDateRange((prev) => ({ ...prev, end: e.target.value || undefined }))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono-num text-xs"
          />
          {(dateRange.start || dateRange.end) && (
            <button
              type="button"
              onClick={() => setDateRange({})}
              className="text-xs text-teal-700 hover:underline cursor-pointer"
            >
              রিসেট
            </button>
          )}
        </div>
      </div>

      {viewMode === 'overview' ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">অঞ্চল / অফিস</th>
                  <th className="px-4 py-3 font-medium text-right">সদস্য</th>
                  <th className="px-4 py-3 font-medium text-right">মোট আদায়</th>
                  <th className="px-4 py-3 font-medium text-right">জেলা ব্যয়</th>
                  <th className="px-4 py-3 font-medium text-right">জেলার নগদ</th>
                  <th className="px-4 py-3 font-medium text-right">অঞ্চল ব্যয়</th>
                  <th className="px-4 py-3 font-medium text-right">অঞ্চলের নগদ</th>
                  <th className="px-4 py-3 font-medium text-right">কেন্দ্রে প্রেরিত</th>
                  <th className="px-4 py-3 font-medium text-right">বকেয়া</th>
                  <th className="px-4 py-3 font-medium text-right no-print">বিস্তারিত</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.regionBreakdown.map((r) => (
                  <tr key={r.regionId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-900">{r.regionNameBn}</p>
                          <p className="text-[11px] text-slate-500 font-mono-num">{r.code}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">{r.memberCount}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-emerald-700">
                      {formatBDT(r.totalCollected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-600">
                      {formatBDT(r.districtExpensesTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-900">
                      {formatBDT(r.districtsCashTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-600">
                      {formatBDT(r.regionExpensesTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-900">
                      {formatBDT(r.regionCashBalance)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-teal-800">
                      {formatBDT(r.transferredRegionToCentralTotal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-red-700">
                      {formatBDT(r.totalDue)}
                    </td>
                    <td className="px-4 py-3 text-right no-print">
                      <button
                        type="button"
                        onClick={() => onSelectRegion(r.regionId)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-50 cursor-pointer"
                      >
                        <span>প্রবেশ</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Filters for Central Ledger */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ভাউচার, খাত, এলাকা/অঞ্চল বা প্রাপক দিয়ে খুঁজুন..."
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as 'all' | CentralEntryType)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
            >
              <option value="all">সকল ধরন (জমা ও ব্যয়)</option>
              <option value="income">শুধু কেন্দ্রীয় জমা</option>
              <option value="expense">শুধু কেন্দ্রীয় ব্যয়</option>
            </select>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as 'all' | CentralCategory)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs bg-white"
            >
              <option value="all">সকল খাত</option>
              {Object.entries(CENTRAL_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {filteredEntries.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                নির্বাচিত ফিল্টারে কোনো কেন্দ্রীয় লেনদেন পাওয়া যায়নি।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-medium">তারিখ ও ভাউচার</th>
                      <th className="px-4 py-3 font-medium">বিবরণ ও খাত</th>
                      <th className="px-4 py-3 font-medium">সংশ্লিষ্ট এলাকা / প্রাপক</th>
                      <th className="px-4 py-3 font-medium">ধরন</th>
                      <th className="px-4 py-3 font-medium text-right">পরিমাণ</th>
                      <th className="px-4 py-3 font-medium">লিপিবদ্ধকারী</th>
                      {canWriteCentral && <th className="px-4 py-3 font-medium text-right no-print">অ্যাকশন</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEntries.map((entry) => (
                      <tr
                        key={entry.id}
                        className={entry.isReversed ? 'bg-slate-50/70 opacity-65' : 'hover:bg-slate-50/70'}
                      >
                        <td className="px-4 py-3">
                          <p className="font-mono-num font-semibold text-slate-900">{entry.voucherNo}</p>
                          <p className="text-[11px] font-mono-num text-slate-500">
                            {formatDateDMY(entry.entryDate)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className={`font-medium text-slate-900 ${entry.isReversed ? 'line-through' : ''}`}>
                            {entry.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {CENTRAL_CATEGORY_LABELS[entry.category]}
                            {entry.paymentMethod ? ` · ${PAYMENT_METHOD_LABELS[entry.paymentMethod]}` : ''}
                          </p>
                          {entry.isReversed && entry.reversalReason && (
                            <p className="text-[11px] text-red-600 mt-0.5">
                              বাতিল কারণ: {entry.reversalReason}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <p>{entry.targetArea || 'কেন্দ্রীয় তহবিল'}</p>
                          {entry.partyName && (
                            <p className="text-[11px] text-slate-500">{entry.partyName}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium ${
                              entry.entryType === 'income'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {entry.entryType === 'income' ? 'কেন্দ্রীয় জমা' : 'কেন্দ্রীয় ব্যয়'}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono-num font-bold ${
                            entry.entryType === 'income' ? 'text-emerald-700' : 'text-amber-800'
                          } ${entry.isReversed ? 'line-through' : ''}`}
                        >
                          {entry.entryType === 'income' ? '+' : '-'} {formatBDT(entry.amount)}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{entry.recordedByName}</td>
                        {canWriteCentral && (
                          <td className="px-4 py-3 text-right no-print">
                            {!entry.isReversed ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setReversingEntry(entry);
                                  setReverseReason('');
                                }}
                                className="rounded border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                রিভার্সাল
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">বাতিলকৃত</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Central Entry Modal */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
          <div className="w-full max-w-lg max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 bg-white">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  {modalType === 'income'
                    ? 'কেন্দ্রীয় তহবিলে সরাসরি জমা এন্ট্রি'
                    : 'কেন্দ্রীয় / মাঠ পর্যায়ের ব্যয় এন্ট্রি'}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  বর্তমান কেন্দ্রীয় ব্যালেন্স:{' '}
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatBDT(liveCentralSummary.centralNetBalance)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalType(null)}
                aria-label="বন্ধ করুন"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {formError}
                </div>
              )}

              {modalType === 'expense' &&
                centralSettings.allowNegativeBalance &&
                Number(amount) > liveCentralSummary.centralNetBalance && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      সতর্কতা: কেন্দ্রীয় নিট ব্যালেন্সের চেয়ে বেশি ব্যয় লিপিবদ্ধ করলে তহবিল ঋণাত্মক (Negative) হয়ে যাবে।
                    </span>
                  </div>
                )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    খাত <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CentralCategory)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {(modalType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((k) => (
                      <option key={k} value={k}>
                        {CENTRAL_CATEGORY_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ভাউচার / রেফারেন্স নম্বর <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={voucherNo}
                    onChange={(e) => setVoucherNo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    বিবরণ / শিরোনাম <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      modalType === 'income'
                        ? 'যেমন: বিশেষ কল্যাণ অনুদান জমা'
                        : 'যেমন: সুপ্রিম কোর্ট শুনানি ফি / রংপুর অঞ্চলে সহায়তা'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    টাকার পরিমাণ (৳) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    তারিখ <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    কোন এলাকা / জায়গার জন্য (Target Area)
                  </label>
                  <input
                    type="text"
                    value={targetArea}
                    onChange={(e) => setTargetArea(e.target.value)}
                    placeholder="যেমন: কেন্দ্রীয় / হাইকোর্ট / নির্দিষ্ট জেলা"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    মাধ্যম
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    প্রাপক / দাতা (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value)}
                    placeholder="ব্যক্তি বা প্রতিষ্ঠানের নাম"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    বিস্তারিত নোট (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              </div>

              <div className="shrink-0 flex justify-end gap-2.5 px-4 py-3.5 sm:px-6 border-t border-slate-200 bg-slate-50/80">
                <button
                  type="button"
                  onClick={() => setModalType(null)}
                  className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] rounded-lg bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reversal Confirm Modal */}
      {reversingEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
          <div className="w-full max-w-md max-h-[calc(100dvh-1rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-6 bg-white">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900">কেন্দ্রীয় লেনদেন বাতিল/রিভার্সাল</h3>
              <button
                type="button"
                onClick={() => setReversingEntry(null)}
                aria-label="বন্ধ করুন"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 space-y-3">
              <p className="text-xs text-slate-600">
                ভাউচার <strong>{reversingEntry.voucherNo}</strong> ({formatBDT(reversingEntry.amount)}) বাতিল করতে কারণ লিখুন:
              </p>
              <input
                type="text"
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="সংশোধন বা বাতিলের কারণ লিখুন..."
                className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="shrink-0 flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setReversingEntry(null)}
                className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-700 cursor-pointer"
              >
                ফিরে যান
              </button>
              <button
                type="button"
                disabled={!reverseReason.trim() || saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onReverseCentralEntry(reversingEntry, reverseReason.trim());
                    setReversingEntry(null);
                  } finally {
                    setSaving(false);
                  }
                }}
                className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                নিশ্চিত বাতিল করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
