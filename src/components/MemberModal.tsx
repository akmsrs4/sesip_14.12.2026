import React, { useMemo, useRef, useState } from 'react';
import { ArrowRightLeft, Building2, X } from 'lucide-react';
import { Member, MemberStatus, Region } from '../types';
import {
  ALL_METRO_THANAS,
  BD_DISTRICTS,
  REGION_DISTRICTS,
  findDistrictByThanaOrUpazila,
  getDistrictsForRegion,
  getMergedDistrictOptions,
  getUpazilasAndThanasForDistrict,
} from '../utils/bdDistricts';
import {
  formatBDT,
  formatFriendlyError,
  hasExtraMobileDigits,
  isValidBDMobile,
  normalizeMobile,
  toSafeInt,
} from '../utils/format';

interface MemberModalProps {
  regionId: string;
  regionName: string;
  initialMember: Member | null;
  isSuperAdmin?: boolean;
  regions?: Region[];
  memberTotalPaid?: number;
  onTransferMember?: (destRegionId: string) => Promise<void>;
  onClose: () => void;
  onSave: (
    data: Omit<Member, 'id' | 'regionId' | 'createdAt' | 'updatedAt' | 'updatedByUid'> & {
      id?: string;
    }
  ) => Promise<void>;
}

const CUSTOM_UPAZILA_VALUE = '__custom_upazila__';

function buildWorkplaceSuggestion(
  regId: string,
  regList: Region[],
  regFallbackName: string,
  dist: string,
  upz: string
): string {
  if (regId === 'thana_education_office') {
    if (upz && dist) return `থানা মাধ্যমিক শিক্ষা অফিস, ${upz}, ${dist}`;
    if (upz) return `থানা মাধ্যমিক শিক্ষা অফিস, ${upz}`;
    if (dist) return `থানা মাধ্যমিক শিক্ষা অফিস, ${dist}`;
    return 'থানা মাধ্যমিক শিক্ষা অফিস';
  }
  if (upz && dist) return `উপজেলা মাধ্যমিক শিক্ষা অফিস, ${upz}, ${dist}`;
  if (dist) return `জেলা শিক্ষা অফিস / কর্মস্থল, ${dist}`;
  const matchedRegion = regList.find((r) => r.id === regId);
  if (matchedRegion) return `আঞ্চলিক কার্যালয়, ${matchedRegion.nameBn}`;
  if (regId) return regFallbackName;
  return '';
}

export const MemberModal: React.FC<MemberModalProps> = ({
  regionId,
  regionName,
  initialMember,
  isSuperAdmin = false,
  regions = [],
  memberTotalPaid = 0,
  onTransferMember,
  onClose,
  onSave,
}) => {
  const initialWorkplaceRegion = useMemo(() => {
    const savedDist = (initialMember?.district || '').trim();
    const mappedList = REGION_DISTRICTS[regionId];
    if (savedDist && mappedList && !mappedList.includes(savedDist)) {
      return '';
    }
    return regionId || '';
  }, [initialMember?.district, regionId]);

  const [serialNo, setSerialNo] = useState(initialMember?.serialNo || '');
  const [writNo, setWritNo] = useState(initialMember?.writNo || 'Writ Petition No 10621 of 2024');
  const [name, setName] = useState(initialMember?.name || '');
  const [designation, setDesignation] = useState(initialMember?.designation || '');
  const [workplaceRegionId, setWorkplaceRegionId] = useState(initialWorkplaceRegion);
  const [workplace, setWorkplace] = useState(initialMember?.workplace || '');
  const [mobile, setMobile] = useState(initialMember?.mobile || '');
  const [whatsappMobile, setWhatsappMobile] = useState(initialMember?.whatsappMobile || '');
  const [email, setEmail] = useState(initialMember?.email || '');
  const [district, setDistrict] = useState(initialMember?.district || '');
  const [upazila, setUpazila] = useState(initialMember?.upazila || '');
  const [customUpazilaMode, setCustomUpazilaMode] = useState(false);
  const [homeDistrict, setHomeDistrict] = useState(initialMember?.homeDistrict || '');
  const [openingBalance, setOpeningBalance] = useState(
    String(initialMember?.openingBalance ?? 0)
  );
  const [status, setStatus] = useState<MemberStatus>(initialMember?.status || 'active');
  const [notes, setNotes] = useState(initialMember?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const lastAutoWorkplaceRef = useRef<string>(initialMember?.workplace ? '' : '');

  const availableWorkplaceRegions = useMemo(() => {
    const active = regions.filter((r) => r.isActive !== false);
    if (active.length > 0) return active;
    if (regionId) {
      return [
        {
          id: regionId,
          code: regionId.toUpperCase(),
          nameBn: regionName,
          address: '',
          isActive: true,
        } as Region,
      ];
    }
    return [];
  }, [regions, regionId, regionName]);

  // SuperAdmin cross-region transfer state
  const otherRegions = useMemo(
    () => regions.filter((r) => r.id !== regionId && r.isActive !== false),
    [regions, regionId]
  );
  const [transferDestId, setTransferDestId] = useState<string>(otherRegions[0]?.id || '');
  const [transferring, setTransferring] = useState(false);

  const districtOptions = useMemo(
    () =>
      getDistrictsForRegion(workplaceRegionId, [
        initialMember?.district,
        district,
      ]),
    [workplaceRegionId, initialMember?.district, district]
  );

  const upazilaOptions = useMemo(
    () =>
      getUpazilasAndThanasForDistrict(district, workplaceRegionId, [
        initialMember?.upazila,
      ]),
    [district, workplaceRegionId, initialMember?.upazila]
  );

  const homeDistrictOptions = useMemo(
    () =>
      getMergedDistrictOptions([
        initialMember?.homeDistrict,
        homeDistrict,
      ]),
    [initialMember?.homeDistrict, homeDistrict]
  );

  const maybeUpdateAutoWorkplace = (
    nextRegId: string,
    nextDist: string,
    nextUpz: string
  ) => {
    const trimmedCurr = workplace.trim();
    const shouldAuto =
      !initialMember &&
      (!trimmedCurr || trimmedCurr === lastAutoWorkplaceRef.current);
    if (!shouldAuto) return;
    const suggestion = buildWorkplaceSuggestion(
      nextRegId,
      availableWorkplaceRegions,
      regionName,
      nextDist,
      nextUpz
    );
    lastAutoWorkplaceRef.current = suggestion;
    setWorkplace(suggestion);
  };

  const handleWorkplaceRegionChange = (nextRegId: string) => {
    setWorkplaceRegionId(nextRegId);
    const validDistricts = getDistrictsForRegion(nextRegId);
    let nextDistrict = district;
    let nextUpazila = upazila;
    if (nextDistrict && !validDistricts.includes(nextDistrict)) {
      nextDistrict = '';
      nextUpazila = '';
      setDistrict('');
      setUpazila('');
      setCustomUpazilaMode(false);
    } else if (nextDistrict) {
      const validUpz = getUpazilasAndThanasForDistrict(nextDistrict, nextRegId);
      if (nextUpazila && !validUpz.includes(nextUpazila)) {
        nextUpazila = '';
        setUpazila('');
      }
    }
    maybeUpdateAutoWorkplace(nextRegId, nextDistrict, nextUpazila);
  };

  const handleDistrictChange = (nextDist: string) => {
    setDistrict(nextDist);
    setCustomUpazilaMode(false);
    const validUpz = getUpazilasAndThanasForDistrict(nextDist, workplaceRegionId);
    const nextUpz = upazila && validUpz.includes(upazila) ? upazila : '';
    setUpazila(nextUpz);
    maybeUpdateAutoWorkplace(workplaceRegionId, nextDist, nextUpz);
  };

  const handleUpazilaSelect = (val: string) => {
    if (val === CUSTOM_UPAZILA_VALUE) {
      setCustomUpazilaMode(true);
      setUpazila('');
      return;
    }
    setCustomUpazilaMode(false);
    setUpazila(val);
    let nextDist = district;
    if (!nextDist && val) {
      const matchedDist = findDistrictByThanaOrUpazila(val);
      if (matchedDist && districtOptions.includes(matchedDist)) {
        nextDist = matchedDist;
        setDistrict(matchedDist);
      }
    }
    maybeUpdateAutoWorkplace(workplaceRegionId, nextDist, val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (hasExtraMobileDigits(mobile)) {
      setError('মোবাইল নম্বরে ১১ ডিজিটের বেশি অঙ্ক রয়েছে। সঠিক ১১ ডিজিটের নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    const normMob = normalizeMobile(mobile);
    if (!name.trim()) {
      setError('সদস্যের নাম আবশ্যক।');
      return;
    }
    if (!isValidBDMobile(normMob)) {
      setError('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (whatsappMobile.trim()) {
      if (hasExtraMobileDigits(whatsappMobile) || !isValidBDMobile(normalizeMobile(whatsappMobile))) {
        setError('হোয়াটসঅ্যাপ নম্বরটি সঠিক ১১ ডিজিটের হতে হবে (ফাঁকা রাখলে মূল মোবাইল নম্বর ব্যবহৃত হবে)।');
        return;
      }
    }
    if (!district.trim()) {
      setError('কর্মস্থল জেলা নির্বাচন করুন।');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: initialMember?.id,
        serialNo: serialNo.trim(),
        writNo: writNo.trim(),
        name: name.trim(),
        designation: designation.trim(),
        workplace: workplace.trim(),
        mobile: normMob,
        whatsappMobile: normalizeMobile(whatsappMobile) || normMob,
        email: email.trim(),
        district: district.trim(),
        upazila: upazila.trim(),
        homeDistrict: homeDistrict.trim(),
        openingBalance: toSafeInt(openingBalance, 0, 10000000),
        status,
        notes: notes.trim(),
      });
      onClose();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'সংরক্ষণ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  const handleCrossRegionTransfer = async () => {
    if (!onTransferMember || !transferDestId) return;
    setError('');
    setTransferring(true);
    try {
      await onTransferMember(transferDestId);
      onClose();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'অঞ্চল বদলি সম্পন্ন করা যায়নি।'));
    } finally {
      setTransferring(false);
    }
  };

  const isThanaOfficeSelected = workplaceRegionId === 'thana_education_office';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-2xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 bg-white">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {initialMember ? 'সদস্যের তথ্য সংশোধন' : 'নতুন সদস্য যোগ করুন'}
            </h3>
            <p className="text-xs text-slate-500 truncate">{regionName}</p>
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">রিট সিরিয়াল নং</label>
                <input
                  type="text"
                  value={serialNo}
                  onChange={(e) => setSerialNo(e.target.value)}
                  placeholder="যেমন: 80"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">রিট পিটিশন নম্বর</label>
                <input
                  type="text"
                  value={writNo}
                  onChange={(e) => setWritNo(e.target.value)}
                  placeholder="Writ Petition No 10621 of 2024"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  সদস্যের পূর্ণ নাম <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: মো: সাইদুর রহমান"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">পদবি</label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="যেমন: উপজেলা একাডেমিক সুপারভাইজার / সহকারী"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Cascading Workplace Geography Selector */}
            <div className="rounded-xl border border-teal-200/80 bg-teal-50/40 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900">
                  <Building2 className="w-3.5 h-3.5 text-teal-700" />
                  <span>কর্মস্থল অঞ্চল, জেলা ও উপজেলা / মেট্রো থানা</span>
                </span>
                <span className="text-[11px] text-teal-700 font-medium">
                  {districtOptions.length} জেলা
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    কর্মস্থল অঞ্চল / অফিস
                  </label>
                  <select
                    value={workplaceRegionId}
                    onChange={(e) => handleWorkplaceRegionChange(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="">— উল্লেখ করা হয়নি / সকল অঞ্চল (৬৪ জেলা) —</option>
                    {availableWorkplaceRegions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nameBn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    কর্মস্থল জেলা <span className="text-red-600">*</span>
                  </label>
                  <select
                    required
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  >
                    <option value="">— উল্লেখ করা হয়নি / জেলা নির্বাচন করুন —</option>
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {isThanaOfficeSelected ? 'থানা / উপজেলা' : 'উপজেলা / মেট্রো থানা'}
                  </label>
                  {!customUpazilaMode ? (
                    <select
                      value={upazila}
                      disabled={!district && !isThanaOfficeSelected}
                      onChange={(e) => handleUpazilaSelect(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="">
                        {!district && !isThanaOfficeSelected
                          ? '— আগে জেলা নির্বাচন করুন —'
                          : '— উল্লেখ করা হয়নি / উপজেলা বা থানা —'}
                      </option>
                      {!district && isThanaOfficeSelected
                        ? ALL_METRO_THANAS.map((entry) => (
                            <option key={`${entry.district}-${entry.thana}`} value={entry.thana}>
                              {entry.label}
                            </option>
                          ))
                        : upazilaOptions.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                      {(district || isThanaOfficeSelected) && (
                        <option value={CUSTOM_UPAZILA_VALUE}>+ অন্যান্য (নিজে লিখুন)...</option>
                      )}
                    </select>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={upazila}
                        onChange={(e) => setUpazila(e.target.value)}
                        placeholder="উপজেলা / থানার নাম লিখুন"
                        className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setCustomUpazilaMode(false);
                          if (!upazilaOptions.includes(upazila)) {
                            setUpazila('');
                          }
                        }}
                        className="shrink-0 min-h-[40px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        তালিকা
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  বর্তমান কর্মস্থল / অফিসের পূর্ণ নাম
                </label>
                <input
                  type="text"
                  value={workplace}
                  onChange={(e) => setWorkplace(e.target.value)}
                  placeholder="উপজেলা/থানা মাধ্যমিক শিক্ষা অফিস বা আঞ্চলিক কার্যালয়"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  মোবাইল নম্বর (ইউনিক আইডি) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
                {initialMember && (
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    নম্বর পরিবর্তন করলেও পূর্বের সকল জমার হিসাব অক্ষুণ্ণ থাকবে।
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">হোয়াটসঅ্যাপ নম্বর</label>
                <input
                  type="text"
                  value={whatsappMobile}
                  onChange={(e) => setWhatsappMobile(e.target.value)}
                  placeholder="একই হলে ফাঁকা রাখুন"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">নিজ জেলা</label>
                <select
                  value={homeDistrict}
                  onChange={(e) => setHomeDistrict(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  <option value="">— উল্লেখ করা হয়নি / নিজ জেলা —</option>
                  {(homeDistrictOptions.length > 0 ? homeDistrictOptions : BD_DISTRICTS).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  পূর্বের মোট জমা / প্রারম্ভিক ব্যালেন্স (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-num focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">সদস্য স্ট্যাটাস</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as MemberStatus)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                >
                  <option value="active">সক্রিয় (কিস্তি প্রযোজ্য)</option>
                  <option value="transferred">বদলি (কিস্তি স্থগিত)</option>
                  <option value="inactive">স্থগিত / অব্যাহতিপ্রাপ্ত</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">মন্তব্য (ঐচ্ছিক)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="অতিরিক্ত কোনো তথ্য"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            {isSuperAdmin && initialMember && onTransferMember && otherRegions.length > 0 && (
              <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-teal-900 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>অন্য অঞ্চল / অফিসে সদস্য বদলি (সুপার অ্যাডমিন)</span>
                </p>
                <p className="text-[11px] text-slate-600">
                  বদলি করলে বর্তমান অঞ্চলে স্ট্যাটাস &quot;বদলি&quot; হবে এবং মোট জমা ({formatBDT(memberTotalPaid)}) নতুন অঞ্চলে প্রারম্ভিক জমা হিসেবে যুক্ত হবে।
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={transferDestId}
                    onChange={(e) => setTransferDestId(e.target.value)}
                    className="flex-1 min-w-[180px] min-h-[40px] rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs"
                  >
                    {otherRegions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nameBn} ({r.code})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={transferring || !transferDestId}
                    onClick={handleCrossRegionTransfer}
                    className="min-h-[40px] rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                  >
                    {transferring ? 'বদলি হচ্ছে...' : 'অঞ্চল বদলি করুন'}
                  </button>
                </div>
              </div>
            )}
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
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
