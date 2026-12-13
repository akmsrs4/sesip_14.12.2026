import React from 'react';
import { Printer, X } from 'lucide-react';
import { PAYMENT_METHOD_LABELS, PaymentEntry, Region } from '../types';
import { formatBDT, formatDateDMY, formatDateTimeDMY } from '../utils/format';

interface ReceiptModalProps {
  region: Region;
  payment: PaymentEntry;
  memberWritNo?: string;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  region,
  payment,
  memberWritNo,
  onClose,
}) => {
  const printedAt = formatDateTimeDMY(new Date());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 print:static print:bg-white print:p-0 print:block">
      <div className="w-full max-w-md max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden print:max-w-full print:max-h-none print:overflow-visible print:border-0 print:shadow-none print:rounded-none">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white no-print">
          <h3 className="text-base font-semibold text-slate-900">দাপ্তরিক জমার রসিদ</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 print:overflow-visible">
          <div className="text-center border-b-2 border-teal-700 pb-3 space-y-0.5">
            <h4 className="text-base font-bold text-slate-900">সেসিপ জনবল কল্যাণ সমিতি</h4>
            <p className="text-xs font-semibold text-teal-800">
              {region.nameBn} ({region.code})
            </p>
            <p className="text-[11px] text-slate-600">{region.address}</p>
            {(region.officePhone || memberWritNo) && (
              <p className="text-[11px] text-slate-500">
                {memberWritNo ? `রিট নং: ${memberWritNo}` : ''}
                {memberWritNo && region.officePhone ? ' · ' : ''}
                {region.officePhone ? `অফিস ফোন: ${region.officePhone}` : ''}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500">রসিদ নম্বর:</span>
              <p className="font-mono-num font-semibold text-slate-900">{payment.receiptNo}</p>
            </div>
            <div className="text-right">
              <span className="text-slate-500">জমার তারিখ:</span>
              <p className="font-mono-num font-medium text-slate-900">
                {formatDateDMY(payment.paymentDate)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">সদস্যের নাম:</span>
              <p className="font-semibold text-slate-900">{payment.memberName}</p>
              <p className="text-[11px] text-slate-500">{payment.memberDistrict}</p>
            </div>
            <div className="text-right">
              <span className="text-slate-500">মোবাইল:</span>
              <p className="font-mono-num text-slate-900">{payment.memberMobile}</p>
            </div>
            <div>
              <span className="text-slate-500">কিস্তি / খাত:</span>
              <p className="text-slate-800">{payment.cycleTitle}</p>
            </div>
            <div className="text-right">
              <span className="text-slate-500">পরিশোধের মাধ্যম:</span>
              <p className="text-slate-800">{PAYMENT_METHOD_LABELS[payment.paymentMethod]}</p>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
            <p className="text-xs text-emerald-700">মোট প্রাপ্ত অর্থ</p>
            <p className="text-2xl font-bold font-mono-num text-emerald-900 mt-1">
              {formatBDT(payment.amount)}
            </p>
          </div>

          {payment.note && (
            <p className="text-xs text-slate-600">মন্তব্য: {payment.note}</p>
          )}

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-[11px] text-slate-600">
            <div>
              <p className="font-medium text-slate-800">আদায়কারী: {payment.recordedByName}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">প্রিন্ট সময়: {printedAt}</p>
            </div>
            <div className="text-right">
              <div className="border-t border-slate-400 inline-block pt-1 px-2 mt-4">
                অনুমোদিত স্বাক্ষর / সিল
              </div>
              {region.adminName && (
                <p className="text-[10px] text-slate-400">{region.adminName}</p>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 flex justify-end gap-2 border-t border-slate-200 px-4 sm:px-6 py-3.5 bg-slate-50/70 no-print">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            বন্ধ করুন
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
};
