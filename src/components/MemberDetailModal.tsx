import React, { useMemo } from 'react';
import { Edit3, PhoneCall, Plus, Receipt, X } from 'lucide-react';
import {
  Member,
  MEMBER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PaymentEntry,
} from '../types';
import { MemberFinancialSummary } from '../utils/calculations';
import { formatBDT, formatDateDMY, toWhatsAppNumber } from '../utils/format';

interface MemberDetailModalProps {
  regionName: string;
  summary: MemberFinancialSummary;
  payments: PaymentEntry[];
  canCollectPayments: boolean;
  canEditMembers: boolean;
  onPrintReceipt: (payment: PaymentEntry) => void;
  onCollectPayment: (memberId: string) => void;
  onEditMember: (member: Member) => void;
  onClose: () => void;
}

export const MemberDetailModal: React.FC<MemberDetailModalProps> = ({
  regionName,
  summary,
  payments,
  canCollectPayments,
  canEditMembers,
  onPrintReceipt,
  onCollectPayment,
  onEditMember,
  onClose,
}) => {
  const { member, openingBalance, ledgerPaymentsNet, totalRequired, totalPaid, balanceDue, status, installments } =
    summary;

  const memberPayments = useMemo(() => {
    return payments
      .filter((p) => p.memberId === member.id)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [payments, member.id]);

  const reversedPaymentIds = useMemo(() => {
    return new Set(
      memberPayments
        .filter((p) => p.entryType === 'reversal' && p.reversedPaymentId)
        .map((p) => p.reversedPaymentId!)
    );
  }, [memberPayments]);

  const waNum = toWhatsAppNumber(member.whatsappMobile || member.mobile);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-3xl max-h-[calc(100dvh-1rem)] sm:max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 bg-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {member.name}
              </h3>
              <span
                className={`text-xs font-semibold ${
                  member.status === 'active'
                    ? 'text-emerald-700'
                    : member.status === 'transferred'
                    ? 'text-amber-700'
                    : 'text-slate-500'
                }`}
              >
                · {MEMBER_STATUS_LABELS[member.status]}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {regionName} · কর্মস্থল জেলা: <strong className="text-slate-700">{member.district}</strong>
              {member.upazila ? ` · ${member.upazila}` : ''}
              {member.serialNo ? ` · সিরিয়াল: ${member.serialNo}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canEditMembers && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditMember(member);
                }}
                className="min-h-[36px] inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">তথ্য এডিট</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Member Profile Info */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <p className="text-[11px] text-slate-500">পদবি ও কর্মস্থল</p>
              <p className="font-medium text-slate-900 mt-0.5">
                {member.designation || 'উল্লেখ নেই'}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">{member.workplace || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">মোবাইল ও ইমেইল</p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="font-mono-num font-semibold text-slate-900">{member.mobile}</span>
                {waNum && (
                  <a
                    href={`https://wa.me/${waNum}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                  >
                    <PhoneCall className="w-3 h-3" />
                    <span>হোয়াটসঅ্যাপ</span>
                  </a>
                )}
              </div>
              {member.email && (
                <p className="text-[11px] text-slate-500 font-mono-num mt-0.5">{member.email}</p>
              )}
            </div>
            <div>
              <p className="text-[11px] text-slate-500">নিজ জেলা ও রিট নম্বর</p>
              <p className="text-slate-800 mt-0.5">
                নিজ জেলা: {member.homeDistrict || '—'}
              </p>
              <p className="text-[11px] text-slate-500 font-mono-num mt-0.5">
                {member.writNo || '—'}
              </p>
            </div>
            {member.notes && (
              <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-200">
                <p className="text-[11px] text-slate-500">প্রোফাইল মন্তব্য</p>
                <p className="text-slate-800 mt-0.5">{member.notes}</p>
              </div>
            )}
          </div>

          {/* Financial KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] text-slate-500">মোট নির্ধারিত</p>
              <p className="text-lg font-bold font-mono-num text-slate-900 mt-0.5">
                {formatBDT(totalRequired)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <p className="text-[11px] text-emerald-800">মোট জমা (শুরু থেকে)</p>
              <p className="text-lg font-bold font-mono-num text-emerald-800 mt-0.5">
                {formatBDT(totalPaid)}
              </p>
              {openingBalance > 0 && (
                <p className="text-[10px] text-emerald-700 font-mono-num mt-0.5">
                  রসিদ: {formatBDT(ledgerPaymentsNet)} + পূর্বের: {formatBDT(openingBalance)}
                </p>
              )}
            </div>
            <div
              className={`rounded-xl border p-3.5 ${
                balanceDue > 0 ? 'border-red-200 bg-red-50/70' : 'border-slate-200 bg-white'
              }`}
            >
              <p className={`text-[11px] ${balanceDue > 0 ? 'text-red-800' : 'text-slate-500'}`}>
                বর্তমান বকেয়া
              </p>
              <p
                className={`text-lg font-bold font-mono-num mt-0.5 ${
                  balanceDue > 0 ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {formatBDT(balanceDue)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] text-slate-500">হিসাবের অবস্থা</p>
              <p
                className={`text-base font-bold mt-1 ${
                  status === 'paid'
                    ? 'text-emerald-700'
                    : status === 'partial'
                    ? 'text-amber-700'
                    : 'text-red-700'
                }`}
              >
                {status === 'paid'
                  ? 'পরিশোধিত'
                  : status === 'partial'
                  ? 'আংশিক জমা'
                  : 'বকেয়া রয়েছে'}
              </p>
            </div>
          </div>

          {/* Installment-wise Breakdown */}
          <div>
            <h4 className="text-xs font-bold text-slate-800 mb-2">
              কিস্তি-ওয়ারি হিসাব বিবরণী ({installments.length})
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-3 font-medium">কিস্তির শিরোনাম</th>
                    <th className="py-2.5 px-3 font-medium">শেষ তারিখ</th>
                    <th className="py-2.5 px-3 font-medium text-right">নির্ধারিত</th>
                    <th className="py-2.5 px-3 font-medium text-right">জমা</th>
                    <th className="py-2.5 px-3 font-medium text-right">বকেয়া</th>
                    <th className="py-2.5 px-3 font-medium text-right">অবস্থা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {installments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-5 text-center text-slate-500">
                        এখনো কোনো সক্রিয় কিস্তি চক্র নির্ধারিত নেই।
                      </td>
                    </tr>
                  ) : (
                    installments.map((inst, i) => {
                      const due = Math.max(0, inst.required - inst.paid);
                      return (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-medium text-slate-900">{inst.title}</td>
                          <td className="py-2.5 px-3 font-mono-num text-slate-500">
                            {formatDateDMY(inst.dueDate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-slate-700">
                            {formatBDT(inst.required)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-emerald-700">
                            {formatBDT(inst.paid)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num text-red-700">
                            {formatBDT(due)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold">
                            {inst.status === 'paid' && <span className="text-emerald-700">পরিশোধিত</span>}
                            {inst.status === 'partial' && <span className="text-amber-700">আংশিক</span>}
                            {inst.status === 'due' && <span className="text-red-700">বকেয়া</span>}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* All Transactions Ledger for this Member */}
          <div>
            <h4 className="text-xs font-bold text-slate-800 mb-2">
              সকল জমার লেনদেন, রসিদ ও মন্তব্য ({memberPayments.length})
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-3 font-medium">তারিখ ও রসিদ</th>
                    <th className="py-2.5 px-3 font-medium">কিস্তি ও মাধ্যম</th>
                    <th className="py-2.5 px-3 font-medium">মন্তব্য / বিবরণ</th>
                    <th className="py-2.5 px-3 font-medium text-right">পরিমাণ</th>
                    <th className="py-2.5 px-3 font-medium text-right">রসিদ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberPayments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        এখনো কোনো লেনদেনের রেকর্ড নেই।
                      </td>
                    </tr>
                  ) : (
                    memberPayments.map((p) => {
                      const isReversedOriginal =
                        p.entryType === 'payment' && reversedPaymentIds.has(p.id);
                      return (
                        <tr
                          key={p.id}
                          className={
                            p.entryType === 'reversal'
                              ? 'bg-amber-50/50'
                              : isReversedOriginal
                              ? 'bg-slate-50 text-slate-400'
                              : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-2.5 px-3 font-mono-num whitespace-nowrap">
                            <p className="font-semibold text-slate-900">{p.receiptNo}</p>
                            <p className="text-[11px] text-slate-500">
                              {formatDateDMY(p.paymentDate)}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-slate-800">{p.cycleTitle}</p>
                            <p className="text-[11px] text-slate-500">
                              {PAYMENT_METHOD_LABELS[p.paymentMethod]} · {p.recordedByName}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {p.entryType === 'reversal' && p.reversalReason ? (
                              <span className="text-amber-800">রিভার্সাল: {p.reversalReason}</span>
                            ) : (
                              p.note || '—'
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono-num font-bold whitespace-nowrap ${
                              p.amount < 0 ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {formatBDT(p.amount)}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {p.entryType === 'payment' ? (
                              <button
                                type="button"
                                onClick={() => onPrintReceipt(p)}
                                className="inline-flex items-center gap-1 text-teal-700 hover:underline font-medium cursor-pointer"
                              >
                                <Receipt className="w-3 h-3" />
                                <span>রসিদ</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-amber-700">রিভার্সাল</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 px-4 sm:px-6 py-3.5 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            বন্ধ করুন
          </button>
          {canCollectPayments && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onCollectPayment(member.id);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন কিস্তি জমা নিন</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
