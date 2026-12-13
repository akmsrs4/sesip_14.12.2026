import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Filter,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CENTRAL_CATEGORY_LABELS,
  CentralEntry,
  CentralReportEntryRow,
  CentralReportRegionRow,
  CentralReportTransferRow,
  ExpenseEntry,
  FundTransfer,
  InstallmentCycle,
  Member,
  PAYMENT_METHOD_LABELS,
  PaymentEntry,
  Region,
} from '../types';
import { computeCentralSummary, DateRangeFilter, isWithinDateRange } from '../utils/calculations';
import {
  formatBDT,
  formatDateDMY,
  formatDateRangeDMY,
  formatFriendlyError,
  toWhatsAppNumber,
} from '../utils/format';

export interface CentralShareTokenPayload {
  title: string;
  recipientNote?: string;
  dateStart?: string;
  dateEnd?: string;
  includeSummary: boolean;
  includeNationalCash: boolean;
  includeRegions: boolean;
  includeTransfers: boolean;
  includeCentralIncome: boolean;
  includeCentralExpenses: boolean;
  receivedFromRegions: number;
  centralDirectIncome: number;
  centralExpenses: number;
  centralNetBalance: number;
  totalCountryCollected: number;
  totalDistrictsCashHeld: number;
  totalRegionsCashHeld: number;
  totalCountryDue: number;
  regionRows: CentralReportRegionRow[];
  transferRows: CentralReportTransferRow[];
  incomeRows: CentralReportEntryRow[];
  expenseRows: CentralReportEntryRow[];
  durationHours: number;
}

interface CentralWhatsAppShareModalProps {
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
  initialDateRange?: DateRangeFilter;
  isSandbox: boolean;
  onCreateToken: (payload: CentralShareTokenPayload) => Promise<string>;
  onClose: () => void;
}

export const CentralWhatsAppShareModal: React.FC<CentralWhatsAppShareModalProps> = ({
  regions,
  dataByRegion,
  centralEntries,
  initialDateRange,
  isSandbox,
  onCreateToken,
  onClose,
}) => {
  const [title, setTitle] = useState('কেন্দ্রীয় তহবিল, স্থানান্তর ও ব্যয় বিবরণী');
  const [recipientNote, setRecipientNote] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [dateRange, setDateRange] = useState<DateRangeFilter>(initialDateRange || {});

  // Section checkboxes
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeNationalCash, setIncludeNationalCash] = useState(true);
  const [includeRegions, setIncludeRegions] = useState(true);
  const [includeTransfers, setIncludeTransfers] = useState(true);
  const [includeCentralIncome, setIncludeCentralIncome] = useState(true);
  const [includeCentralExpenses, setIncludeCentralExpenses] = useState(true);

  // Fine-grained item selection (null = all matching items included)
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[] | null>(null);
  const [selectedTransferIds, setSelectedTransferIds] = useState<string[] | null>(null);
  const [selectedIncomeIds, setSelectedIncomeIds] = useState<string[] | null>(null);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[] | null>(null);
  const [pickerTab, setPickerTab] = useState<'none' | 'regions' | 'transfers' | 'income' | 'expenses'>('none');

  // Expiry controls
  const [hours, setHours] = useState<number>(24);
  const [customHours, setCustomHours] = useState<string>('24');
  const [generatedUrl, setGeneratedUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const baseSummary = useMemo(
    () => computeCentralSummary(regions, dataByRegion, centralEntries, dateRange),
    [regions, dataByRegion, centralEntries, dateRange]
  );

  // Candidate rows respecting dateRange
  const candidateRegionRows: CentralReportRegionRow[] = useMemo(
    () =>
      baseSummary.regionBreakdown.map((r) => ({
        regionId: r.regionId,
        regionNameBn: r.regionNameBn,
        code: r.code,
        memberCount: r.memberCount,
        totalCollected: r.totalCollected,
        districtExpensesTotal: r.districtExpensesTotal,
        districtsCashTotal: r.districtsCashTotal,
        regionExpensesTotal: r.regionExpensesTotal,
        regionCashBalance: r.regionCashBalance,
        transferredToCentral: r.transferredRegionToCentralTotal,
        totalDue: r.totalDue,
      })),
    [baseSummary.regionBreakdown]
  );

  const candidateTransfers: CentralReportTransferRow[] = useMemo(() => {
    const rows: CentralReportTransferRow[] = [];
    for (const r of regions) {
      const transfers = dataByRegion[r.id]?.fundTransfers || [];
      for (const t of transfers) {
        if (
          !t.isReversed &&
          t.direction === 'region_to_central' &&
          isWithinDateRange(t.transferDate, dateRange)
        ) {
          rows.push({
            id: t.id,
            regionId: t.regionId,
            regionName: t.regionName || r.nameBn,
            transferNo: t.transferNo,
            transferDate: t.transferDate,
            paymentMethod: t.paymentMethod,
            amount: Math.round(t.amount),
            note: t.note || '',
          });
        }
      }
    }
    return rows.sort((a, b) => b.transferDate.localeCompare(a.transferDate));
  }, [regions, dataByRegion, dateRange]);

  const candidateIncomes: CentralReportEntryRow[] = useMemo(
    () =>
      centralEntries
        .filter(
          (e) =>
            !e.isReversed &&
            e.entryType === 'income' &&
            isWithinDateRange(e.entryDate, dateRange)
        )
        .map((e) => ({
          id: e.id,
          entryType: e.entryType,
          category: e.category,
          voucherNo: e.voucherNo,
          title: e.title,
          amount: Math.round(e.amount),
          entryDate: e.entryDate,
          targetArea: e.targetArea || '',
          partyName: e.partyName || '',
          paymentMethod: e.paymentMethod,
          note: e.note || '',
        })),
    [centralEntries, dateRange]
  );

  const candidateExpenses: CentralReportEntryRow[] = useMemo(
    () =>
      centralEntries
        .filter(
          (e) =>
            !e.isReversed &&
            e.entryType === 'expense' &&
            isWithinDateRange(e.entryDate, dateRange)
        )
        .map((e) => ({
          id: e.id,
          entryType: e.entryType,
          category: e.category,
          voucherNo: e.voucherNo,
          title: e.title,
          amount: Math.round(e.amount),
          entryDate: e.entryDate,
          targetArea: e.targetArea || '',
          partyName: e.partyName || '',
          paymentMethod: e.paymentMethod,
          note: e.note || '',
        })),
    [centralEntries, dateRange]
  );

  // Active selected subsets
  const chosenRegionRows = useMemo(() => {
    if (!includeRegions) return [];
    if (!selectedRegionIds) return candidateRegionRows;
    const set = new Set(selectedRegionIds);
    return candidateRegionRows.filter((r) => set.has(r.regionId));
  }, [includeRegions, selectedRegionIds, candidateRegionRows]);

  const chosenTransfers = useMemo(() => {
    if (!includeTransfers) return [];
    const regionSet = selectedRegionIds ? new Set(selectedRegionIds) : null;
    const trfSet = selectedTransferIds ? new Set(selectedTransferIds) : null;
    return candidateTransfers.filter((t) => {
      if (regionSet && !regionSet.has(t.regionId)) return false;
      if (trfSet && !trfSet.has(t.id)) return false;
      return true;
    });
  }, [includeTransfers, selectedRegionIds, selectedTransferIds, candidateTransfers]);

  const chosenIncomes = useMemo(() => {
    if (!includeCentralIncome) return [];
    if (!selectedIncomeIds) return candidateIncomes;
    const set = new Set(selectedIncomeIds);
    return candidateIncomes.filter((i) => set.has(i.id));
  }, [includeCentralIncome, selectedIncomeIds, candidateIncomes]);

  const chosenExpenses = useMemo(() => {
    if (!includeCentralExpenses) return [];
    if (!selectedExpenseIds) return candidateExpenses;
    const set = new Set(selectedExpenseIds);
    return candidateExpenses.filter((e) => set.has(e.id));
  }, [includeCentralExpenses, selectedExpenseIds, candidateExpenses]);

  // Totals preserve full central accounting accuracy when toggling table visibility,
  // and recalculate cleanly when the user explicitly narrows down specific items in a picker.
  const selectedMetrics = useMemo(() => {
    const isRegionSubset = includeRegions && selectedRegionIds !== null;
    const isTransferSubset =
      includeTransfers && (selectedTransferIds !== null || selectedRegionIds !== null);
    const isIncomeSubset = includeCentralIncome && selectedIncomeIds !== null;
    const isExpenseSubset = includeCentralExpenses && selectedExpenseIds !== null;

    const receivedFromRegions = isTransferSubset
      ? chosenTransfers.reduce((s, t) => s + t.amount, 0)
      : isRegionSubset
      ? chosenRegionRows.reduce((s, r) => s + r.transferredToCentral, 0)
      : baseSummary.receivedFromRegions;

    const centralDirectIncome = isIncomeSubset
      ? chosenIncomes.reduce((s, i) => s + i.amount, 0)
      : baseSummary.centralDirectIncome;

    const centralExpenses = isExpenseSubset
      ? chosenExpenses.reduce((s, e) => s + e.amount, 0)
      : baseSummary.centralExpenses;

    const centralNetBalance = receivedFromRegions + centralDirectIncome - centralExpenses;

    const totalCountryCollected = isRegionSubset
      ? chosenRegionRows.reduce((s, r) => s + r.totalCollected, 0) + centralDirectIncome
      : baseSummary.totalCountryCollected - baseSummary.centralDirectIncome + centralDirectIncome;
    const totalDistrictsCashHeld = isRegionSubset
      ? chosenRegionRows.reduce((s, r) => s + r.districtsCashTotal, 0)
      : baseSummary.totalDistrictsCashHeld;
    const totalRegionsCashHeld = isRegionSubset
      ? chosenRegionRows.reduce((s, r) => s + r.regionCashBalance, 0)
      : baseSummary.totalRegionsCashHeld;
    const totalCountryDue = isRegionSubset
      ? chosenRegionRows.reduce((s, r) => s + r.totalDue, 0)
      : baseSummary.totalCountryDue;

    return {
      receivedFromRegions,
      centralDirectIncome,
      centralExpenses,
      centralNetBalance,
      totalCountryCollected,
      totalDistrictsCashHeld,
      totalRegionsCashHeld,
      totalCountryDue,
    };
  }, [
    includeTransfers,
    includeRegions,
    includeCentralIncome,
    includeCentralExpenses,
    selectedRegionIds,
    selectedTransferIds,
    selectedIncomeIds,
    selectedExpenseIds,
    chosenTransfers,
    chosenRegionRows,
    chosenIncomes,
    chosenExpenses,
    baseSummary,
  ]);

  const toggleInSelection = (
    allIds: string[],
    current: string[] | null,
    setter: (next: string[] | null) => void,
    targetId: string
  ) => {
    const active = new Set(current ?? allIds);
    if (active.has(targetId)) {
      active.delete(targetId);
    } else {
      active.add(targetId);
    }
    if (active.size === allIds.length) {
      setter(null);
    } else {
      setter(Array.from(active));
    }
    setGeneratedUrl('');
  };

  const buildMessage = (link: string) => {
    const lines = [
      `আসসালামু আলাইকুম,`,
      `সেসিপ (SESIP) জনবল কল্যাণ সমিতি — কেন্দ্রীয় হিসাব`,
      `বিবরণী: ${title.trim() || 'কেন্দ্রীয় তহবিল ও হিসাব বিবরণী'}`,
    ];
    if (recipientNote.trim()) {
      lines.push(`উদ্দেশ্য / প্রাপক: ${recipientNote.trim()}`);
    }
    if (dateRange.start || dateRange.end) {
      lines.push(`সময়সীমা: ${formatDateRangeDMY(dateRange.start, dateRange.end)}`);
    }
    lines.push('');
    lines.push(`নির্বাচিত কেন্দ্রীয় হিসাব বিবরণী দেখতে নিচের নিরাপদ লিংকে ক্লিক করুন।`);
    lines.push(
      `(নিরাপত্তার স্বার্থে লিংকটি আগামী ${hours} ঘণ্টা পর স্বয়ংক্রিয়ভাবে অকার্যকর হয়ে যাবে):`
    );
    lines.push(link);
    return lines.join('\n');
  };

  const handleGenerate = async () => {
    setError('');
    if (
      !includeSummary &&
      !includeNationalCash &&
      !includeRegions &&
      !includeTransfers &&
      !includeCentralIncome &&
      !includeCentralExpenses
    ) {
      setError('অন্তত একটি রিপোর্ট অংশ নির্বাচন করুন।');
      return;
    }

    if (includeRegions && chosenRegionRows.length === 0) {
      setError('অঞ্চল তালিকা চালু থাকলে অন্তত একটি অঞ্চল নির্বাচন করুন বা অংশটি বন্ধ করুন।');
      return;
    }

    const parsed = Number(customHours);
    const effectiveHours =
      Number.isFinite(parsed) && parsed >= 0.5
        ? Math.max(0.5, Math.min(720, parsed))
        : hours;
    setHours(effectiveHours);
    setCustomHours(String(effectiveHours));
    setLoading(true);
    try {
      const tokenId = await onCreateToken({
        title: title.trim() || 'কেন্দ্রীয় তহবিল ও হিসাব বিবরণী',
        recipientNote: recipientNote.trim(),
        dateStart: dateRange.start || '',
        dateEnd: dateRange.end || '',
        includeSummary,
        includeNationalCash,
        includeRegions,
        includeTransfers,
        includeCentralIncome,
        includeCentralExpenses,
        ...selectedMetrics,
        regionRows: chosenRegionRows,
        transferRows: chosenTransfers,
        incomeRows: chosenIncomes,
        expenseRows: chosenExpenses,
        durationHours: effectiveHours,
      });
      const url = `${window.location.origin}/?centralReport=${encodeURIComponent(tokenId)}`;
      setGeneratedUrl(url);
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'কেন্দ্রীয় শেয়ার লিংক তৈরি করা যায়নি।'));
    } finally {
      setLoading(false);
    }
  };

  const cleanPhone = recipientPhone.trim() ? toWhatsAppNumber(recipientPhone) : '';
  const whatsappHref = generatedUrl
    ? cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(buildMessage(generatedUrl))}`
      : `https://wa.me/?text=${encodeURIComponent(buildMessage(generatedUrl))}`
    : '#';

  const handleCopy = async () => {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(buildMessage(generatedUrl));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-xl max-h-[calc(100dvh-1rem)] sm:max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 truncate">
                নির্বাচনযোগ্য কেন্দ্রীয় হোয়াটসঅ্যাপ রিপোর্ট শেয়ার
              </h3>
              <p className="text-xs text-slate-500 truncate">
                ঠিক যে অংশ ও হিসাবগুলো দেখাতে চান সেগুলো সিলেক্ট করে মেয়াদযুক্ত নিরাপদ লিংক পাঠান
              </p>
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

        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {isSandbox && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
              ডেমো প্রিভিউ মোডে তৈরি লিংক শুধু নমুনা; অন্য ডিভাইস থেকে দেখতে লাইভ পোর্টালে লগইন করুন।
            </div>
          )}

          {/* Title, Note, Target Number & Date Range */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                রিপোর্টের শিরোনাম *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setGeneratedUrl('');
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                প্রাপক / বিবরণ নোট (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={recipientNote}
                onChange={(e) => {
                  setRecipientNote(e.target.value);
                  setGeneratedUrl('');
                }}
                placeholder="যেমন: কেন্দ্রীয় কার্যকরী কমিটি / অডিট পর্যালোচনা"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                নির্দিষ্ট হোয়াটসঅ্যাপ নম্বর (খালি রাখলে যে কাউকে/গ্রুপে পাঠানো যাবে)
              </label>
              <input
                type="text"
                value={recipientPhone}
                onChange={(e) => setRecipientPhone(e.target.value)}
                placeholder="017XXXXXXXX অথবা খালি রাখুন"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-num focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <Filter className="w-3.5 h-3.5 text-teal-700" />
                তারিখ সীমা:
              </span>
              <input
                type="date"
                value={dateRange.start || ''}
                onChange={(e) => {
                  setDateRange((prev) => ({ ...prev, start: e.target.value || undefined }));
                  setGeneratedUrl('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono-num text-xs"
              />
              <span className="text-slate-400">থেকে</span>
              <input
                type="date"
                value={dateRange.end || ''}
                onChange={(e) => {
                  setDateRange((prev) => ({ ...prev, end: e.target.value || undefined }));
                  setGeneratedUrl('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono-num text-xs"
              />
              {(dateRange.start || dateRange.end) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateRange({});
                    setGeneratedUrl('');
                  }}
                  className="text-teal-700 font-medium hover:underline cursor-pointer"
                >
                  সব তারিখ
                </button>
              )}
            </div>
          </div>

          {/* Section Checkboxes */}
          <div>
            <p className="text-xs font-semibold text-slate-800 mb-2">
              কী কী হিসাব এই রিপোর্টে দেখাবে তা সিলেক্ট করুন:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={includeSummary}
                  onChange={(e) => {
                    setIncludeSummary(e.target.checked);
                    setGeneratedUrl('');
                  }}
                  className="mt-0.5 accent-teal-700"
                />
                <div>
                  <p className="font-semibold text-slate-800">কেন্দ্রীয় সারসংক্ষেপ ও নিট ব্যালেন্স</p>
                  <p className="text-[11px] text-slate-500">
                    প্রাপ্ত, সরাসরি জমা, মোট ব্যয় ও বর্তমান কেন্দ্রীয় ব্যালেন্স
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={includeNationalCash}
                  onChange={(e) => {
                    setIncludeNationalCash(e.target.checked);
                    setGeneratedUrl('');
                  }}
                  className="mt-0.5 accent-teal-700"
                />
                <div>
                  <p className="font-semibold text-slate-800">সারাদেশের ৩-স্তরের নগদ স্থিতি</p>
                  <p className="text-[11px] text-slate-500">
                    মোট আদায়, জেলার হাতে, অঞ্চলের হাতে ও বকেয়া
                  </p>
                </div>
              </label>

              <div className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRegions}
                    onChange={(e) => {
                      setIncludeRegions(e.target.checked);
                      setGeneratedUrl('');
                    }}
                    className="mt-0.5 accent-teal-700"
                  />
                  <div className="flex-1">
                    <p className="font-semibold text-slate-800">
                      অঞ্চলভিত্তিক তহবিল সারসংক্ষেপ ({chosenRegionRows.length}/{candidateRegionRows.length})
                    </p>
                  </div>
                </label>
                {includeRegions && candidateRegionRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerTab(pickerTab === 'regions' ? 'none' : 'regions')}
                    className="text-[11px] font-medium text-teal-700 hover:underline pl-5 cursor-pointer"
                  >
                    {pickerTab === 'regions' ? 'তালিকা বন্ধ করুন' : 'নির্দিষ্ট অঞ্চল বাছাই করুন →'}
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeTransfers}
                    onChange={(e) => {
                      setIncludeTransfers(e.target.checked);
                      setGeneratedUrl('');
                    }}
                    className="mt-0.5 accent-teal-700"
                  />
                  <div className="flex-1">
                    <p className="font-semibold text-slate-800">
                      অঞ্চল → কেন্দ্রে টাকা স্থানান্তর তালিকা ({chosenTransfers.length}/{candidateTransfers.length})
                    </p>
                  </div>
                </label>
                {includeTransfers && candidateTransfers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerTab(pickerTab === 'transfers' ? 'none' : 'transfers')}
                    className="text-[11px] font-medium text-teal-700 hover:underline pl-5 cursor-pointer"
                  >
                    {pickerTab === 'transfers' ? 'তালিকা বন্ধ করুন' : 'নির্দিষ্ট স্থানান্তর বাছাই করুন →'}
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCentralIncome}
                    onChange={(e) => {
                      setIncludeCentralIncome(e.target.checked);
                      setGeneratedUrl('');
                    }}
                    className="mt-0.5 accent-teal-700"
                  />
                  <div className="flex-1">
                    <p className="font-semibold text-slate-800">
                      কেন্দ্রের সরাসরি জমা/অনুদান ({chosenIncomes.length}/{candidateIncomes.length})
                    </p>
                  </div>
                </label>
                {includeCentralIncome && candidateIncomes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerTab(pickerTab === 'income' ? 'none' : 'income')}
                    className="text-[11px] font-medium text-teal-700 hover:underline pl-5 cursor-pointer"
                  >
                    {pickerTab === 'income' ? 'তালিকা বন্ধ করুন' : 'নির্দিষ্ট জমা বাছাই করুন →'}
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCentralExpenses}
                    onChange={(e) => {
                      setIncludeCentralExpenses(e.target.checked);
                      setGeneratedUrl('');
                    }}
                    className="mt-0.5 accent-teal-700"
                  />
                  <div className="flex-1">
                    <p className="font-semibold text-slate-800">
                      কেন্দ্রের ব্যয় ও খরচসমূহ ({chosenExpenses.length}/{candidateExpenses.length})
                    </p>
                  </div>
                </label>
                {includeCentralExpenses && candidateExpenses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPickerTab(pickerTab === 'expenses' ? 'none' : 'expenses')}
                    className="text-[11px] font-medium text-teal-700 hover:underline pl-5 cursor-pointer"
                  >
                    {pickerTab === 'expenses' ? 'তালিকা বন্ধ করুন' : 'নির্দিষ্ট ব্যয় বাছাই করুন →'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Fine-grained Picker Drawer */}
          {pickerTab !== 'none' && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-teal-900">
                  {pickerTab === 'regions' && 'নির্দিষ্ট অঞ্চলসমূহ টিক দিন'}
                  {pickerTab === 'transfers' && 'নির্দিষ্ট অঞ্চল → কেন্দ্র স্থানান্তর এন্ট্রি টিক দিন'}
                  {pickerTab === 'income' && 'নির্দিষ্ট কেন্দ্রীয় জমা এন্ট্রি টিক দিন'}
                  {pickerTab === 'expenses' && 'নির্দিষ্ট কেন্দ্রীয় ব্যয় এন্ট্রি টিক দিন'}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (pickerTab === 'regions') setSelectedRegionIds(null);
                      if (pickerTab === 'transfers') setSelectedTransferIds(null);
                      if (pickerTab === 'income') setSelectedIncomeIds(null);
                      if (pickerTab === 'expenses') setSelectedExpenseIds(null);
                      setGeneratedUrl('');
                    }}
                    className="text-teal-700 font-medium hover:underline cursor-pointer"
                  >
                    সবগুলো টিক দিন
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (pickerTab === 'regions') setSelectedRegionIds([]);
                      if (pickerTab === 'transfers') setSelectedTransferIds([]);
                      if (pickerTab === 'income') setSelectedIncomeIds([]);
                      if (pickerTab === 'expenses') setSelectedExpenseIds([]);
                      setGeneratedUrl('');
                    }}
                    className="text-slate-600 hover:underline cursor-pointer"
                  >
                    সব আনটিক
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {pickerTab === 'regions' &&
                  candidateRegionRows.map((r) => {
                    const checked = !selectedRegionIds || selectedRegionIds.includes(r.regionId);
                    return (
                      <label
                        key={r.regionId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              toggleInSelection(
                                candidateRegionRows.map((x) => x.regionId),
                                selectedRegionIds,
                                setSelectedRegionIds,
                                r.regionId
                              )
                            }
                            className="accent-teal-700"
                          />
                          <span className="font-medium text-slate-800">{r.regionNameBn}</span>
                        </span>
                        <span className="font-mono-num text-slate-600">
                          কেন্দ্রে: {formatBDT(r.transferredToCentral)}
                        </span>
                      </label>
                    );
                  })}

                {pickerTab === 'transfers' &&
                  candidateTransfers.map((t) => {
                    const checked = !selectedTransferIds || selectedTransferIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              toggleInSelection(
                                candidateTransfers.map((x) => x.id),
                                selectedTransferIds,
                                setSelectedTransferIds,
                                t.id
                              )
                            }
                            className="accent-teal-700"
                          />
                          <span className="truncate">
                            <strong>{t.regionName}</strong> · {formatDateDMY(t.transferDate)} ({t.transferNo} ·{' '}
                            {PAYMENT_METHOD_LABELS[t.paymentMethod]})
                          </span>
                        </span>
                        <span className="font-mono-num font-semibold text-teal-800 shrink-0">
                          {formatBDT(t.amount)}
                        </span>
                      </label>
                    );
                  })}

                {pickerTab === 'income' &&
                  candidateIncomes.map((i) => {
                    const checked = !selectedIncomeIds || selectedIncomeIds.includes(i.id);
                    return (
                      <label
                        key={i.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              toggleInSelection(
                                candidateIncomes.map((x) => x.id),
                                selectedIncomeIds,
                                setSelectedIncomeIds,
                                i.id
                              )
                            }
                            className="accent-teal-700"
                          />
                          <span className="truncate">
                            <strong>{i.title}</strong> · {formatDateDMY(i.entryDate)} ({CENTRAL_CATEGORY_LABELS[i.category]})
                          </span>
                        </span>
                        <span className="font-mono-num font-semibold text-emerald-700 shrink-0">
                          {formatBDT(i.amount)}
                        </span>
                      </label>
                    );
                  })}

                {pickerTab === 'expenses' &&
                  candidateExpenses.map((e) => {
                    const checked = !selectedExpenseIds || selectedExpenseIds.includes(e.id);
                    return (
                      <label
                        key={e.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              toggleInSelection(
                                candidateExpenses.map((x) => x.id),
                                selectedExpenseIds,
                                setSelectedExpenseIds,
                                e.id
                              )
                            }
                            className="accent-teal-700"
                          />
                          <span className="truncate">
                            <strong>{e.title}</strong> · {formatDateDMY(e.entryDate)} ({e.targetArea || 'কেন্দ্রীয়'})
                          </span>
                        </span>
                        <span className="font-mono-num font-semibold text-amber-800 shrink-0">
                          {formatBDT(e.amount)}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Selected Summary Preview */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs">
            <div>
              <p className="text-[11px] text-slate-500">অঞ্চল থেকে প্রাপ্ত</p>
              <p className="font-mono-num font-bold text-teal-800 mt-0.5">
                {formatBDT(selectedMetrics.receivedFromRegions)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">সিলেক্টকৃত সরাসরি জমা</p>
              <p className="font-mono-num font-bold text-emerald-700 mt-0.5">
                {formatBDT(selectedMetrics.centralDirectIncome)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">সিলেক্টকৃত ব্যয়</p>
              <p className="font-mono-num font-bold text-amber-800 mt-0.5">
                {formatBDT(selectedMetrics.centralExpenses)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">হিসাবকৃত ব্যালেন্স</p>
              <p
                className={`font-mono-num font-bold mt-0.5 ${
                  selectedMetrics.centralNetBalance < 0 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {formatBDT(selectedMetrics.centralNetBalance)}
              </p>
            </div>
          </div>

          {/* Duration Picker */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              লিংকের মেয়াদ নির্ধারণ করুন (সময় শেষে স্বয়ংক্রিয়ভাবে অকার্যকর হয়ে যাবে)
            </label>
            <div className="flex flex-wrap gap-2">
              {[1, 6, 12, 24, 48, 72].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setHours(h);
                    setCustomHours(String(h));
                    setGeneratedUrl('');
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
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
                  min={0.5}
                  max={720}
                  step="any"
                  value={customHours}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomHours(val);
                    const n = Number(val);
                    if (Number.isFinite(n) && n >= 0.5 && n <= 720) setHours(n);
                    setGeneratedUrl('');
                  }}
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num"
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
              <span>
                {loading ? 'নিরাপদ লিংক তৈরি হচ্ছে...' : 'মেয়াদযুক্ত কেন্দ্রীয় রিপোর্ট লিংক তৈরি করুন'}
              </span>
            </button>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-xs font-medium text-emerald-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    মেয়াদযুক্ত হোয়াটসঅ্যাপ মেসেজ প্রস্তুত ({hours} ঘণ্টার জন্য সক্রিয়)
                  </p>
                  <a
                    href={generatedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 hover:underline"
                  >
                    <span>লিংক দেখুন</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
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
                  <span>
                    {cleanPhone ? 'নির্দিষ্ট নম্বরে হোয়াটসঅ্যাপ পাঠান' : 'হোয়াটসঅ্যাপে যে কাউকে পাঠান'}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2.5 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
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
