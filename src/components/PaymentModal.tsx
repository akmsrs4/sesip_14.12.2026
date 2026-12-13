import React, { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import {
  InstallmentCycle,
  Member,
  MEMBER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PaymentEntry,
  PaymentMethod,
} from '../types';
import { getDistrictsForRegion, getUpazilasAndThanasForDistrict } from '../utils/bdDistricts';
import type { MemberFinancialSummary } from '../utils/calculations';
import {
  formatBDT,
  formatDateDMY,
  formatFriendlyError,
  generateSafeId,
  todayISO,
  toSafeInt,
} from '../utils/format';

interface PaymentModalProps {
  regionId?: string;
  regionName: string;
  members: Member[];
  memberSummaries?: MemberFinancialSummary[];
  cycles: InstallmentCycle[];
  initialMemberId?: string;
  lockedDistrict?: string;
  onSave: (input: {
    member: Member;
    cycleId: string;
    cycleTitle: string;
    amount: number;
    receiptNo: string;
    paymentMethod: PaymentMethod;
    paymentDate: string;
    note?: string;
  }) => Promise<PaymentEntry>;
  onClose: () => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  regionId,
  regionName,
  members,
  memberSummaries,
  cycles,
  initialMemberId,
  lockedDistrict,
  onSave,
  onClose,
}) => {
  const activeCycles = cycles.filter((c) => c.isActive);
  const initialMember = initialMemberId
    ? members.find((m) => m.id === initialMemberId)
    : undefined;

  const [memberId, setMemberId] = useState(initialMember?.id || members[0]?.id || '');
  const [pickerExpanded, setPickerExpanded] = useState(!initialMemberId);
  const [districtFilter, setDistrictFilter] = useState<string>(
    lockedDistrict || initialMember?.district || 'all'
  );
  const [upazilaFilter, setUpazilaFilter] = useState<string>('all');
  const [memberSearch, setMemberSearch] = useState('');

  const [cycleId, setCycleId] = useState(activeCycles[0]?.id || 'general');
  const [amount, setAmount] = useState(String(activeCycles[0]?.amountPerMember || 2000));
  const [receiptNo, setReceiptNo] = useState(`MR-${generateSafeId('', 6).toUpperCase()}`);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bkash');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const summaryByMemberId = useMemo(() => {
    const map = new Map<string, MemberFinancialSummary>();
    for (const ms of memberSummaries || []) {
      map.set(ms.member.id, ms);
    }
    return map;
  }, [memberSummaries]);

  const effectiveDistrict = lockedDistrict || districtFilter;

  const districtOptions = useMemo(
    () =>
      getDistrictsForRegion(
        regionId,
        members.map((m) => m.district)
      ).filter((d) => members.some((m) => m.district === d) || d === lockedDistrict),
    [regionId, members, lockedDistrict]
  );

  const upazilaOptions = useMemo(() => {
    if (effectiveDistrict === 'all') return [];
    const distMembers = members.filter((m) => m.district === effectiveDistrict);
    return getUpazilasAndThanasForDistrict(
      effectiveDistrict,
      regionId,
      distMembers.map((m) => m.upazila)
    ).filter((u) => distMembers.some((m) => m.upazila === u));
  }, [effectiveDistrict, regionId, members]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (effectiveDistrict !== 'all' && m.district !== effectiveDistrict) return false;
      if (effectiveDistrict !== 'all' && upazilaFilter !== 'all' && m.upazila !== upazilaFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.mobile.includes(q) ||
        (m.serialNo || '').toLowerCase().includes(q) ||
        (m.district || '').toLowerCase().includes(q) ||
        (m.upazila || '').toLowerCase().includes(q) ||
        (m.workplace || '').toLowerCase().includes(q)
      );
    });
  }, [members, effectiveDistrict, upazilaFilter, memberSearch]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === memberId) || null,
    [members, memberId]
  );
  const selectedSummary = selectedMember ? summaryByMemberId.get(selectedMember.id) : undefined;

  const handleCycleChange = (newId: string) => {
    setCycleId(newId);
    const found = activeCycles.find((c) => c.id === newId);
    if (found) {
      setAmount(String(found.amountPerMember));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const member = members.find((m) => m.id === memberId);
    if (!member) {
      setError('সদস্য নির্বাচন করুন।');
      return;
    }
    const amt = toSafeInt(amount, 0, 10000000);
    if (amt <= 0) {
      setError('সঠিক জমার পরিমাণ (৳) লিখুন।');
      return;
    }
    if (!receiptNo.trim()) {
      setError('রসিদ নম্বর আবশ্যক।');
      return;
    }

    const cycleObj = activeCycles.find((c) => c.id === cycleId);
    const cycleTitle = cycleObj ? cycleObj.title : 'মামলার কিস্তি / সাধারণ জমা';

    setSaving(true);
    try {
      await onSave({
        member,
        cycleId,
        cycleTitle,
        amount: amt,
        receiptNo: receiptNo.trim(),
        paymentMethod,
        paymentDate,
        note: note.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'জমা সংরক্ষণ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-xl max-h-[calc(100dvh-1rem)] sm:max-h-[92dvh] rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-white">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">কিস্তি জমা এন্ট্রি</h3>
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

            {/* Selected Member Banner + Easy Filterable Picker */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-500">নির্বাচিত সদস্য</p>
                  {selectedMember ? (
                    <>
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {selectedMember.name}
                        {selectedMember.serialNo ? (
                          <span className="ml-1.5 font-mono-num text-xs font-normal text-slate-500">
                            (#{selectedMember.serialNo})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {selectedMember.district}
                        {selectedMember.upazila ? ` · ${selectedMember.upazila}` : ''} ·{' '}
                        <span className="font-mono-num">{selectedMember.mobile}</span>
                        {selectedSummary && (
                          <>
                            {' '}
                            · জমা:{' '}
                            <span className="font-mono-num font-semibold text-emerald-700">
                              {formatBDT(selectedSummary.totalPaid)}
                            </span>{' '}
                            · বকেয়া:{' '}
                            <span
                              className={`font-mono-num font-semibold ${
                                selectedSummary.balanceDue > 0 ? 'text-red-700' : 'text-slate-600'
                              }`}
                            >
                              {formatBDT(selectedSummary.balanceDue)}
                            </span>
                          </>
                        )}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-red-600 font-medium">কোনো সদস্য নির্বাচিত নয়</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPickerExpanded((v) => !v)}
                  className="text-xs font-medium text-teal-700 hover:underline cursor-pointer shrink-0"
                >
                  {pickerExpanded ? 'তালিকা সংক্ষিপ্ত করুন' : 'অন্য সদস্য খুঁজুন / বদলান'}
                </button>
              </div>

              {pickerExpanded && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={effectiveDistrict}
                      disabled={Boolean(lockedDistrict)}
                      onChange={(e) => {
                        setDistrictFilter(e.target.value);
                        setUpazilaFilter('all');
                      }}
                      aria-label="জেলা ফিল্টার"
                      className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100"
                    >
                      <option value="all">সকল জেলা ({districtOptions.length})</option>
                      {districtOptions.map((d) => (
                        <option key={d} value={d}>
                          জেলা: {d}
                        </option>
                      ))}
                    </select>

                    {effectiveDistrict !== 'all' && upazilaOptions.length > 0 ? (
                      <select
                        value={upazilaFilter}
                        onChange={(e) => setUpazilaFilter(e.target.value)}
                        aria-label="উপজেলা ফিল্টার"
                        className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="all">সকল উপজেলা / থানা ({upazilaOptions.length})</option>
                        {upazilaOptions.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-[11px] text-slate-500 flex items-center px-1">
                        মিল পাওয়া গেছে: <strong className="mx-1 font-mono-num">{filteredMembers.length}</strong> জন
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="নাম, মোবাইল, সিরিয়াল, জেলা বা কর্মস্থল লিখে খুঁজুন..."
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                    {filteredMembers.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        এই ফিল্টারে কোনো সদস্য পাওয়া যায়নি।
                      </p>
                    ) : (
                      filteredMembers.map((m) => {
                        const ms = summaryByMemberId.get(m.id);
                        const active = m.id === memberId;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setMemberId(m.id);
                            }}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                              active ? 'bg-teal-50/90' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
                                {active && <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" />}
                                <span className="truncate">{m.name}</span>
                                {m.serialNo && (
                                  <span className="font-mono-num text-[11px] font-normal text-slate-500 shrink-0">
                                    #{m.serialNo}
                                  </span>
                                )}
                                {m.status !== 'active' && (
                                  <span className="text-[10px] font-normal text-amber-700 shrink-0">
                                    [{MEMBER_STATUS_LABELS[m.status]}]
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {m.district}
                                {m.upazila ? ` · ${m.upazila}` : ''} ·{' '}
                                <span className="font-mono-num">{m.mobile}</span>
                                {m.workplace ? ` · ${m.workplace}` : ''}
                              </p>
                            </div>
                            {ms && (
                              <div className="text-right shrink-0 font-mono-num">
                                <p
                                  className={`text-[11px] font-semibold ${
                                    ms.balanceDue > 0 ? 'text-red-700' : 'text-emerald-700'
                                  }`}
                                >
                                  {ms.balanceDue > 0 ? `বকেয়া: ${formatBDT(ms.balanceDue)}` : 'পরিশোধিত'}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  জমা: {formatBDT(ms.totalPaid)}
                                </p>
                              </div>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">কিস্তি চক্র</label>
              <select
                value={cycleId}
                onChange={(e) => handleCycleChange(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {activeCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({formatBDT(c.amountPerMember)})
                  </option>
                ))}
                <option value="general">সাধারণ / অগ্রিম কিস্তি জমা</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  জমার পরিমাণ (টাকা)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  রসিদ নম্বর (ডুপ্লিকেট প্রতিরোধ)
                </label>
                <input
                  type="text"
                  required
                  value={receiptNo}
                  onChange={(e) => setReceiptNo(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">পরিশোধের মাধ্যম</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  তারিখ <span className="font-mono-num text-[11px] font-normal text-slate-500">({formatDateDMY(paymentDate)})</span>
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">মন্তব্য / TrxID</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="যেমন: bKash TrxID বা ব্যাংক রেফারেন্স"
                className="w-full min-h-[42px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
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
              disabled={saving || !selectedMember}
              className="min-h-[40px] rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'জমা নিশ্চিত করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
