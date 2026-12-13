import React, { useEffect, useState } from 'react';
import { Clock, Landmark, Printer, ShieldAlert } from 'lucide-react';
import { fetchPublicCentralReportToken } from '../services/firestoreService';
import {
  CENTRAL_CATEGORY_LABELS,
  CentralReportToken,
  PAYMENT_METHOD_LABELS,
} from '../types';
import { formatBDT, formatDateDMY, formatDateRangeDMY, formatDateTimeDMY } from '../utils/format';
import { DeveloperFooter } from './DeveloperFooter';

interface PublicCentralReportViewProps {
  tokenId: string;
}

export const PublicCentralReportView: React.FC<PublicCentralReportViewProps> = ({ tokenId }) => {
  const [state, setState] = useState<'loading' | 'valid' | 'expired' | 'invalid'>('loading');
  const [token, setToken] = useState<CentralReportToken | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicCentralReportToken(tokenId).then((res) => {
      if (!active) return;
      setState(res.status);
      if (res.token) setToken(res.token);
    });
    return () => {
      active = false;
    };
  }, [tokenId]);

  if (state === 'loading') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-8 text-center">
          <div className="h-8 w-8 rounded-full border-2 border-teal-700 border-t-transparent animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-600">কেন্দ্রীয় হিসাব বিবরণী যাচাই করা হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (state !== 'valid' || !token) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900 mb-2">
            রিপোর্ট লিংকটির মেয়াদ শেষ বা অকার্যকর
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            নিরাপত্তার স্বার্থে এই অস্থায়ী কেন্দ্রীয় হিসাব লিংকটির নির্ধারিত সময়সীমা শেষ হয়ে গেছে অথবা কর্তৃপক্ষ কর্তৃক বাতিল করা হয়েছে।
          </p>
          <a
            href="/"
            className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            মূল পোর্টালে যান
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-4xl mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        {/* Official Institutional Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                সেসিপ (SESIP) জনবল কল্যাণ সমিতি — কেন্দ্রীয় হিসাব
              </h1>
              <p className="text-sm font-semibold text-teal-800 mt-0.5">{token.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {token.dateStart || token.dateEnd
                  ? `সময়সীমা: ${formatDateRangeDMY(token.dateStart, token.dateEnd)}`
                  : 'সর্বকালীন সমন্বিত হিসাব'}
                {token.recipientNote ? ` · ${token.recipientNote}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রিন্ট / PDF</span>
          </button>
        </div>

        {/* Expiry Notice Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="w-3.5 h-3.5" />
            <span>অস্থায়ী নিরাপদ কেন্দ্রীয় রিপোর্ট ({token.durationHours} ঘণ্টার জন্য প্রযোজ্য)</span>
          </span>
          <span className="font-mono-num">মেয়াদ শেষ: {formatDateTimeDMY(token.expiresAt)}</span>
        </div>

        {/* Summary KPIs */}
        {token.includeSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">অঞ্চল থেকে কেন্দ্রে প্রাপ্ত</p>
              <p className="text-lg font-bold font-mono-num text-teal-800 mt-1">
                {formatBDT(token.receivedFromRegions)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-xs text-emerald-800">কেন্দ্রের সরাসরি জমা</p>
              <p className="text-lg font-bold font-mono-num text-emerald-800 mt-1">
                {formatBDT(token.centralDirectIncome)}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="text-xs text-amber-800">কেন্দ্রের মোট ব্যয়</p>
              <p className="text-lg font-bold font-mono-num text-amber-800 mt-1">
                {formatBDT(token.centralExpenses)}
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 ${
                token.centralNetBalance < 0
                  ? 'border-red-300 bg-red-50'
                  : 'border-teal-200 bg-teal-50/60'
              }`}
            >
              <p className="text-xs text-slate-600">কেন্দ্রীয় নিট ব্যালেন্স</p>
              <p
                className={`text-lg font-bold font-mono-num mt-1 ${
                  token.centralNetBalance < 0 ? 'text-red-700' : 'text-teal-900'
                }`}
              >
                {formatBDT(token.centralNetBalance)}
              </p>
            </div>
          </div>
        )}

        {/* National 3-Tier Strip */}
        {token.includeNationalCash && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-700 mb-2.5">
              সারাদেশের ৩-স্তর নগদ স্থিতি
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-slate-500">সারাদেশে মোট আদায়</p>
                <p className="font-mono-num font-bold text-slate-900 text-sm">
                  {formatBDT(token.totalCountryCollected)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">জেলার হাতে নগদ</p>
                <p className="font-mono-num font-bold text-slate-900 text-sm">
                  {formatBDT(token.totalDistrictsCashHeld)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">অঞ্চলের হাতে নগদ</p>
                <p className="font-mono-num font-bold text-slate-900 text-sm">
                  {formatBDT(token.totalRegionsCashHeld)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">সারাদেশে মোট বকেয়া</p>
                <p className="font-mono-num font-bold text-red-700 text-sm">
                  {formatBDT(token.totalCountryDue)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Selected Regions Breakdown */}
        {token.includeRegions && token.regionRows.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              অঞ্চলভিত্তিক তহবিল হিসাব ({token.regionRows.length})
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">অঞ্চল</th>
                    <th className="py-2.5 px-3 font-medium text-right">সদস্য</th>
                    <th className="py-2.5 px-3 font-medium text-right">আদায়</th>
                    <th className="py-2.5 px-3 font-medium text-right">জেলা ব্যয়</th>
                    <th className="py-2.5 px-3 font-medium text-right">অঞ্চল ব্যয়</th>
                    <th className="py-2.5 px-3 font-medium text-right">কেন্দ্রে প্রেরিত</th>
                    <th className="py-2.5 px-3 font-medium text-right">বকেয়া</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {token.regionRows.map((r) => (
                    <tr key={r.regionId}>
                      <td className="py-2 px-3 font-medium text-slate-900">{r.regionNameBn}</td>
                      <td className="py-2 px-3 text-right font-mono-num">{r.memberCount}</td>
                      <td className="py-2 px-3 text-right font-mono-num text-emerald-700 font-semibold">
                        {formatBDT(r.totalCollected)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num">
                        {formatBDT(r.districtExpensesTotal)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num">
                        {formatBDT(r.regionExpensesTotal)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num text-teal-800 font-semibold">
                        {formatBDT(r.transferredToCentral)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num text-red-700">
                        {formatBDT(r.totalDue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Selected Region -> Central Transfers */}
        {token.includeTransfers && (
          <div>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              অঞ্চল → কেন্দ্রে টাকা স্থানান্তর তালিকা ({token.transferRows.length})
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">তারিখ ও রেফারেন্স</th>
                    <th className="py-2.5 px-3 font-medium">প্রেরক অঞ্চল</th>
                    <th className="py-2.5 px-3 font-medium">মাধ্যম ও নোট</th>
                    <th className="py-2.5 px-3 font-medium text-right">পরিমাণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {token.transferRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-5 text-center text-slate-500">
                        কোনো স্থানান্তর নির্বাচিত বা অন্তর্ভুক্ত নেই।
                      </td>
                    </tr>
                  ) : (
                    token.transferRows.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 px-3 font-mono-num">
                          <span className="font-medium text-slate-900">{t.transferNo}</span> ·{' '}
                          <span className="text-slate-500">{formatDateDMY(t.transferDate)}</span>
                        </td>
                        <td className="py-2 px-3 font-medium text-slate-800">{t.regionName}</td>
                        <td className="py-2 px-3 text-slate-600">
                          {PAYMENT_METHOD_LABELS[t.paymentMethod]}
                          {t.note ? ` · ${t.note}` : ''}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-num font-semibold text-teal-800">
                          {formatBDT(t.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Selected Central Direct Income */}
        {token.includeCentralIncome && (
          <div>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              কেন্দ্রের সরাসরি জমা ও অনুদান ({token.incomeRows.length})
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">তারিখ ও ভাউচার</th>
                    <th className="py-2.5 px-3 font-medium">বিবরণ ও খাত</th>
                    <th className="py-2.5 px-3 font-medium">দাতা / এলাকা</th>
                    <th className="py-2.5 px-3 font-medium text-right">পরিমাণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {token.incomeRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-5 text-center text-slate-500">
                        কোনো সরাসরি জমা অন্তর্ভুক্ত নেই।
                      </td>
                    </tr>
                  ) : (
                    token.incomeRows.map((i) => (
                      <tr key={i.id}>
                        <td className="py-2 px-3 font-mono-num">
                          <span className="font-medium text-slate-900">{i.voucherNo}</span> ·{' '}
                          <span className="text-slate-500">{formatDateDMY(i.entryDate)}</span>
                        </td>
                        <td className="py-2 px-3">
                          <p className="font-medium text-slate-900">{i.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {CENTRAL_CATEGORY_LABELS[i.category]}
                            {i.paymentMethod ? ` · ${PAYMENT_METHOD_LABELS[i.paymentMethod]}` : ''}
                          </p>
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {i.partyName || i.targetArea || 'কেন্দ্রীয় তহবিল'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-num font-semibold text-emerald-700">
                          +{formatBDT(i.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Selected Central Expenses */}
        {token.includeCentralExpenses && (
          <div>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              কেন্দ্রের ব্যয় ও এলাকাভিত্তিক খরচ ({token.expenseRows.length})
            </h2>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">তারিখ ও ভাউচার</th>
                    <th className="py-2.5 px-3 font-medium">বিবরণ ও খাত</th>
                    <th className="py-2.5 px-3 font-medium">এলাকা ও প্রাপক</th>
                    <th className="py-2.5 px-3 font-medium text-right">পরিমাণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {token.expenseRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-5 text-center text-slate-500">
                        কোনো ব্যয় অন্তর্ভুক্ত নেই।
                      </td>
                    </tr>
                  ) : (
                    token.expenseRows.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2 px-3 font-mono-num">
                          <span className="font-medium text-slate-900">{e.voucherNo}</span> ·{' '}
                          <span className="text-slate-500">{formatDateDMY(e.entryDate)}</span>
                        </td>
                        <td className="py-2 px-3">
                          <p className="font-medium text-slate-900">{e.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {CENTRAL_CATEGORY_LABELS[e.category]}
                            {e.paymentMethod ? ` · ${PAYMENT_METHOD_LABELS[e.paymentMethod]}` : ''}
                          </p>
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {e.targetArea || 'কেন্দ্রীয়'}
                          {e.partyName ? ` · ${e.partyName}` : ''}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-num font-semibold text-amber-800">
                          -{formatBDT(e.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>প্রস্তুতকারী: {token.createdByName}</span>
          <span>প্রস্তুতের সময়: {formatDateTimeDMY(token.createdAt)} · অস্থায়ী নিরাপদ বিবরণী</span>
        </div>
      </div>
      <DeveloperFooter compact className="max-w-4xl mx-auto mt-6 rounded-2xl border border-slate-200" />
    </div>
  );
};
