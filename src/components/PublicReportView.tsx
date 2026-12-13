import React, { useEffect, useState } from 'react';
import { Clock, Printer, ShieldAlert, ShieldCheck } from 'lucide-react';
import { fetchPublicReportToken } from '../services/firestoreService';
import { ReportToken } from '../types';
import { formatBDT, formatDateDMY, formatDateTimeDMY } from '../utils/format';
import { DeveloperFooter } from './DeveloperFooter';

interface PublicReportViewProps {
  tokenId: string;
}

export const PublicReportView: React.FC<PublicReportViewProps> = ({ tokenId }) => {
  const [state, setState] = useState<'loading' | 'valid' | 'expired' | 'invalid'>('loading');
  const [token, setToken] = useState<ReportToken | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicReportToken(tokenId).then((res) => {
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
          <p className="text-sm text-slate-600">রিপোর্ট তথ্য যাচাই করা হচ্ছে...</p>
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
            নিরাপত্তার স্বার্থে এই অস্থায়ী রিপোর্ট লিংকটির নির্ধারিত সময়সীমা শেষ হয়ে গেছে অথবা অ্যাডমিন কর্তৃক বাতিল করা হয়েছে। হালনাগাদ হিসাবের জন্য আপনার আঞ্চলিক/অফিস প্রতিনিধির সাথে যোগাযোগ করুন।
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
      <div className="max-w-2xl mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 mb-6">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">সেসিপ জনবল কল্যাণ সমিতি</h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {token.regionName} {token.regionAddress ? `· ${token.regionAddress}` : ''}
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

        {/* Expiry Notice */}
        <div className="mb-6 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock className="w-3.5 h-3.5" />
            <span>অস্থায়ী নিরাপদ রিপোর্ট ({token.durationHours} ঘণ্টার জন্য প্রযোজ্য)</span>
          </span>
          <span className="font-mono-num">মেয়াদ শেষ: {formatDateTimeDMY(token.expiresAt)}</span>
        </div>

        {/* Member Summary Header */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-sm">
          <div>
            <p className="text-xs text-slate-500">সদস্যের নাম</p>
            <p className="font-semibold text-slate-900 mt-0.5">{token.memberName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">মোবাইল নম্বর (সংরক্ষিত)</p>
            <p className="font-mono-num font-medium text-slate-800 mt-0.5">{token.maskedMobile}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">জেলা / উপজেলা</p>
            <p className="text-slate-800 mt-0.5">
              {token.district || '—'} {token.upazila ? `· ${token.upazila}` : ''}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">রিট / সিরিয়াল নম্বর</p>
            <p className="font-mono-num text-slate-800 mt-0.5">
              {token.writNo || '—'} {token.serialNo ? `(ক্রমিক ${token.serialNo})` : ''}
            </p>
          </div>
        </div>

        {/* Financial Totals Row */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs text-slate-500">মোট নির্ধারিত</p>
            <p className="text-lg font-bold font-mono-num text-slate-900 mt-1">
              {formatBDT(token.totalRequired)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs text-emerald-700">সর্বমোট জমা</p>
            <p className="text-lg font-bold font-mono-num text-emerald-800 mt-1">
              {formatBDT(token.totalPaid)}
            </p>
          </div>
          <div
            className={`rounded-xl border p-4 ${
              token.balanceDue > 0
                ? 'border-red-200 bg-red-50'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <p className={`text-xs ${token.balanceDue > 0 ? 'text-red-700' : 'text-slate-500'}`}>
              বর্তমান বকেয়া
            </p>
            <p
              className={`text-lg font-bold font-mono-num mt-1 ${
                token.balanceDue > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {formatBDT(token.balanceDue)}
            </p>
          </div>
        </div>

        {token.openingBalance > 0 && (
          <p className="text-xs text-slate-600 mb-4">
            পূর্বের প্রারম্ভিক জমা অন্তর্ভুক্ত: <span className="font-mono-num font-semibold">{formatBDT(token.openingBalance)}</span>
          </p>
        )}

        {/* Installment Breakdown Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <th className="py-2.5 px-3 font-medium">কিস্তির বিবরণ</th>
                <th className="py-2.5 px-3 font-medium">তারিখ</th>
                <th className="py-2.5 px-3 font-medium text-right">নির্ধারিত</th>
                <th className="py-2.5 px-3 font-medium text-right">জমা</th>
                <th className="py-2.5 px-3 font-medium text-right">অবস্থা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {token.installments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                    এখনো কোনো কিস্তি চক্র নির্ধারণ করা হয়নি।
                  </td>
                </tr>
              ) : (
                token.installments.map((inst, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-3 font-medium text-slate-800">{inst.title}</td>
                    <td className="py-2.5 px-3 font-mono-num text-xs text-slate-500">
                      {formatDateDMY(inst.dueDate)}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-right text-slate-700">
                      {formatBDT(inst.required)}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num text-right text-emerald-700 font-medium">
                      {formatBDT(inst.paid)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-xs font-medium">
                      {inst.status === 'paid' && <span className="text-emerald-700">পরিশোধিত</span>}
                      {inst.status === 'partial' && <span className="text-amber-700">আংশিক</span>}
                      {inst.status === 'due' && <span className="text-red-700">বকেয়া</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-6 text-xs text-slate-400 text-center">
          প্রস্তুতের সময়: {formatDateTimeDMY(token.createdAt)} · সেসিপ জনবল কল্যাণ সমিতি — অস্থায়ী হিসাব বিবরণী
        </p>
      </div>
      <DeveloperFooter compact className="max-w-2xl mx-auto mt-6 rounded-2xl border border-slate-200" />
    </div>
  );
};
