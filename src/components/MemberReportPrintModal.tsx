import React, { useMemo, useState } from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { MEMBER_STATUS_LABELS, PaymentEntry, Region } from '../types';
import { MemberFinancialSummary } from '../utils/calculations';
import { formatBDT, formatDateDMY, formatDateTimeDMY } from '../utils/format';
import {
  buildLastPaymentDateByMember,
  sortMemberSummariesForExport,
} from '../utils/importExport';

export type MemberPrintMode = 'financial' | 'directory';

interface MemberReportPrintModalProps {
  mode: MemberPrintMode;
  region: Region;
  summaries: MemberFinancialSummary[];
  payments: PaymentEntry[];
  filterSummary: string;
  onClose: () => void;
}

export const MemberReportPrintModal: React.FC<MemberReportPrintModalProps> = ({
  mode,
  region,
  summaries,
  payments,
  filterSummary,
  onClose,
}) => {
  const [reportMode, setReportMode] = useState<MemberPrintMode>(mode);
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');

  const sortedSummaries = useMemo(
    () => sortMemberSummariesForExport(summaries, region.nameBn),
    [summaries, region.nameBn]
  );

  const lastPaymentDateMap = useMemo(() => buildLastPaymentDateByMember(payments), [payments]);

  const totals = useMemo(() => {
    return sortedSummaries.reduce(
      (acc, ms) => {
        acc.required += ms.totalRequired;
        acc.paid += ms.totalPaid;
        acc.due += ms.balanceDue;
        return acc;
      },
      { required: 0, paid: 0, due: 0 }
    );
  }, [sortedSummaries]);

  const printedAt = formatDateTimeDMY(new Date());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 print:static print:bg-white print:p-0 print:block">
      <style media="print">{`@page { size: A4 ${orientation}; margin: 9mm; }`}</style>

      <div className="w-full max-w-6xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden print:max-w-none print:w-full print:max-h-none print:overflow-visible print:border-0 print:shadow-none print:rounded-none">
        {/* Top Interactive Toolbar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white no-print">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-teal-700 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {reportMode === 'financial'
                ? 'সদস্যভিত্তিক জমা-বকেয়া রিপোর্ট — প্রিন্ট ও PDF'
                : 'সদস্য নামের তালিকা — প্রিন্ট ও PDF'}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setReportMode('financial')}
                className={`px-2.5 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
                  reportMode === 'financial'
                    ? 'bg-white text-teal-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                জমা-বকেয়া
              </button>
              <button
                type="button"
                onClick={() => setReportMode('directory')}
                className={`px-2.5 py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
                  reportMode === 'directory'
                    ? 'bg-white text-teal-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                নামের তালিকা
              </button>
            </div>

            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as 'landscape' | 'portrait')}
              aria-label="পৃষ্ঠার মাপ"
              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="landscape">A4 আড়াআড়ি (Landscape)</option>
              <option value="portrait">A4 খাড়া (Portrait)</option>
            </select>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={sortedSummaries.length === 0}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট / PDF সেভ করুন</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tip strip */}
        <div className="shrink-0 bg-teal-50/70 border-b border-teal-100 px-4 sm:px-6 py-2 text-[11px] text-teal-900 no-print">
          প্রিন্ট / PDF সেভ বাটনে ক্লিক করে ব্রাউজারের Destination হিসেবে <strong>Save as PDF</strong> নির্বাচন করলে সরাসরি পরিষ্কার PDF ফাইল ডাউনলোড হবে। অঞ্চল ও জেলা অনুযায়ী সদস্যরা পাশাপাশি এবং কর্মস্থল জেলার পর নাম সাজানো আছে।
        </div>

        {/* Printable Document Sheet */}
        <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 space-y-4 bg-white print:overflow-visible print:p-0">
          {/* Official Print Header */}
          <div className="border-b-2 border-teal-800 pb-3 text-center space-y-0.5">
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              সেসিপ জনবল কল্যাণ সমিতি
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-teal-800">
              {region.nameBn} ({region.code}) —{' '}
              {reportMode === 'financial'
                ? 'সদস্যভিত্তিক জমা-বকেয়া ও আর্থিক রিপোর্ট'
                : 'সদস্যদের পূর্ণাঙ্গ নামের তালিকা'}
            </p>
            <p className="text-[11px] text-slate-600">
              {region.address}
              {region.officePhone ? ` · অফিস ফোন: ${region.officePhone}` : ''}
            </p>
            <p className="text-[11px] text-slate-600 pt-0.5">
              ফিল্টার: <strong className="text-slate-800">{filterSummary}</strong> · মোট সদস্য:{' '}
              <strong className="font-mono-num text-slate-900">{sortedSummaries.length} জন</strong> ·
              প্রিন্ট/PDF সময়: <span className="font-mono-num">{printedAt}</span>
            </p>
          </div>

          {reportMode === 'financial' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">তালিকাভুক্ত সদস্য</p>
                <p className="text-sm font-bold font-mono-num text-slate-900">
                  {sortedSummaries.length} জন
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-[11px] text-slate-500">মোট নির্ধারিত প্রাপ্য</p>
                <p className="text-sm font-bold font-mono-num text-slate-900">
                  {formatBDT(totals.required)}
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2">
                <p className="text-[11px] text-emerald-800">মোট জমা (শুরু থেকে এ পর্যন্ত)</p>
                <p className="text-sm font-bold font-mono-num text-emerald-800">
                  {formatBDT(totals.paid)}
                </p>
              </div>
              <div className="rounded-lg border border-red-200 bg-red-50/60 px-3 py-2">
                <p className="text-[11px] text-red-800">মোট বকেয়া</p>
                <p className="text-sm font-bold font-mono-num text-red-700">
                  {formatBDT(totals.due)}
                </p>
              </div>
            </div>
          )}

          {sortedSummaries.length === 0 ? (
            <div className="rounded-xl border border-slate-200 py-10 text-center text-xs text-slate-500">
              নির্বাচিত ফিল্টারে কোনো সদস্য পাওয়া যায়নি।
            </div>
          ) : reportMode === 'financial' ? (
            <div className="rounded-xl border border-slate-300 overflow-x-auto print:overflow-visible">
              <table className="w-full text-left border-collapse text-[11px] leading-snug">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">ক্রমিক / সিরিয়াল</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">অঞ্চল</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">কর্মস্থল জেলা</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">সদস্যের নাম ও পদবি</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">উপজেলা ও নিজ জেলা</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">মোবাইল ও হোয়াটসঅ্যাপ</th>
                    <th className="py-2 px-2 font-semibold text-right border-r border-slate-200">নির্ধারিত</th>
                    <th className="py-2 px-2 font-semibold text-right border-r border-slate-200">
                      মোট জমা (শুরু থেকে এ পর্যন্ত)
                    </th>
                    <th className="py-2 px-2 font-semibold text-right border-r border-slate-200">বকেয়া</th>
                    <th className="py-2 px-2 font-semibold text-center border-r border-slate-200">অবস্থা</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">সর্বশেষ জমা</th>
                    <th className="py-2 px-2 font-semibold">মন্তব্য</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {sortedSummaries.map((ms, idx) => {
                    const lastIso = lastPaymentDateMap.get(ms.member.id);
                    const wa = ms.member.whatsappMobile || ms.member.mobile;
                    return (
                      <tr key={ms.member.id} className="hover:bg-slate-50/70">
                        <td className="py-1.5 px-2 font-mono-num text-slate-600 border-r border-slate-200 whitespace-nowrap">
                          {idx + 1}
                          {ms.member.serialNo ? ` (#${ms.member.serialNo})` : ''}
                        </td>
                        <td className="py-1.5 px-2 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                          {region.nameBn}
                        </td>
                        <td className="py-1.5 px-2 font-semibold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                          {ms.member.district || '—'}
                        </td>
                        <td className="py-1.5 px-2 border-r border-slate-200">
                          <p className="font-semibold text-slate-900">{ms.member.name}</p>
                          {(ms.member.designation || ms.member.workplace) && (
                            <p className="text-[10px] text-slate-500">
                              {[ms.member.designation, ms.member.workplace].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-slate-700 border-r border-slate-200">
                          <p>{ms.member.upazila || '—'}</p>
                          {ms.member.homeDistrict && (
                            <p className="text-[10px] text-slate-500">নিজ: {ms.member.homeDistrict}</p>
                          )}
                        </td>
                        <td className="py-1.5 px-2 font-mono-num text-slate-800 border-r border-slate-200 whitespace-nowrap">
                          <p>{ms.member.mobile}</p>
                          {wa && wa !== ms.member.mobile && (
                            <p className="text-[10px] text-slate-500">WA: {wa}</p>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono-num text-slate-700 border-r border-slate-200 whitespace-nowrap">
                          {formatBDT(ms.totalRequired)}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono-num font-semibold text-emerald-700 border-r border-slate-200 whitespace-nowrap">
                          {formatBDT(ms.totalPaid)}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono-num font-semibold border-r border-slate-200 whitespace-nowrap">
                          <span className={ms.balanceDue > 0 ? 'text-red-700' : 'text-slate-500'}>
                            {formatBDT(ms.balanceDue)}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-center font-medium border-r border-slate-200 whitespace-nowrap">
                          {ms.status === 'paid' && <span className="text-emerald-700">পরিশোধিত</span>}
                          {ms.status === 'partial' && <span className="text-amber-700">আংশিক</span>}
                          {ms.status === 'due' && <span className="text-red-700">বকেয়া</span>}
                        </td>
                        <td className="py-1.5 px-2 font-mono-num text-slate-600 border-r border-slate-200 whitespace-nowrap">
                          {lastIso ? formatDateDMY(lastIso) : '—'}
                        </td>
                        <td className="py-1.5 px-2 text-slate-600 max-w-[160px] break-words">
                          {ms.member.notes || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-100 font-bold text-slate-900">
                    <td colSpan={6} className="py-2 px-2 text-right border-r border-slate-200">
                      সর্বমোট ({sortedSummaries.length} জন সদস্য):
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num border-r border-slate-200 whitespace-nowrap">
                      {formatBDT(totals.required)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-emerald-700 border-r border-slate-200 whitespace-nowrap">
                      {formatBDT(totals.paid)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-red-700 border-r border-slate-200 whitespace-nowrap">
                      {formatBDT(totals.due)}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-300 overflow-x-auto print:overflow-visible">
              <table className="w-full text-left border-collapse text-[11px] leading-snug">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">ক্রমিক</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">রীট সিরিয়াল নং</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">অঞ্চল</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">কর্মস্থল জেলা</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">সদস্যের নাম</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">পদবি ও বর্তমান কর্মস্থল</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">উপজেলা ও নিজ জেলা</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">মোবাইল ও হোয়াটসঅ্যাপ</th>
                    <th className="py-2 px-2 font-semibold border-r border-slate-200">Email Address</th>
                    <th className="py-2 px-2 font-semibold text-center">স্ট্যাটাস</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {sortedSummaries.map((ms, idx) => {
                    const wa = ms.member.whatsappMobile || ms.member.mobile;
                    return (
                      <tr key={ms.member.id} className="hover:bg-slate-50/70">
                        <td className="py-1.5 px-2 font-mono-num text-slate-600 border-r border-slate-200 whitespace-nowrap">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2 font-mono-num text-slate-700 border-r border-slate-200 whitespace-nowrap">
                          {ms.member.serialNo || '—'}
                        </td>
                        <td className="py-1.5 px-2 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                          {region.nameBn}
                        </td>
                        <td className="py-1.5 px-2 font-semibold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                          {ms.member.district || '—'}
                        </td>
                        <td className="py-1.5 px-2 font-semibold text-slate-900 border-r border-slate-200">
                          {ms.member.name}
                        </td>
                        <td className="py-1.5 px-2 text-slate-700 border-r border-slate-200">
                          <p>{ms.member.designation || '—'}</p>
                          {ms.member.workplace && (
                            <p className="text-[10px] text-slate-500">{ms.member.workplace}</p>
                          )}
                        </td>
                        <td className="py-1.5 px-2 text-slate-700 border-r border-slate-200">
                          <p>{ms.member.upazila || '—'}</p>
                          {ms.member.homeDistrict && (
                            <p className="text-[10px] text-slate-500">নিজ: {ms.member.homeDistrict}</p>
                          )}
                        </td>
                        <td className="py-1.5 px-2 font-mono-num text-slate-800 border-r border-slate-200 whitespace-nowrap">
                          <p>{ms.member.mobile}</p>
                          {wa && wa !== ms.member.mobile && (
                            <p className="text-[10px] text-slate-500">WA: {wa}</p>
                          )}
                        </td>
                        <td className="py-1.5 px-2 font-mono-num text-[10px] text-slate-600 border-r border-slate-200 break-all">
                          {ms.member.email || '—'}
                        </td>
                        <td className="py-1.5 px-2 text-center text-slate-700 whitespace-nowrap">
                          {MEMBER_STATUS_LABELS[ms.member.status]}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Signatory Block */}
          <div className="grid grid-cols-3 gap-6 pt-8 text-center text-xs text-slate-700">
            <div>
              <div className="border-t border-slate-400 pt-1">প্রস্তুতকারী</div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-1">কোষাধ্যক্ষ</div>
            </div>
            <div>
              <div className="border-t border-slate-400 pt-1">আঞ্চলিক / কেন্দ্রীয় অ্যাডমিন</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
