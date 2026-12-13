import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Edit3,
  KeyRound,
  Mail,
  MessageCircle,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Region,
  ROLE_LABELS,
  StaffPermissions,
  StaffUser,
  UserRole,
} from '../types';
import { CleanupCategory } from '../services/firestoreService';
import { getDistrictsForRegion } from '../utils/bdDistricts';
import {
  formatFriendlyError,
  hasExtraMobileDigits,
  isValidBDMobile,
  normalizeMobile,
} from '../utils/format';
import { SuperAdminResetPanel } from './SuperAdminResetPanel';

interface StaffAndOfficesPanelProps {
  regions: Region[];
  currentRegion: Region;
  staffList: StaffUser[];
  isSuperAdmin: boolean;
  isRegionalAdmin: boolean;
  enableMemberWhatsAppShare: boolean;
  onToggleMemberWhatsAppShare: (enabled: boolean) => Promise<void>;
  onCreateRegion: (input: {
    nameBn: string;
    nameEn: string;
    code: string;
    address: string;
    officePhone?: string;
    adminName?: string;
    adminMobile?: string;
    defaultTokenHours?: number;
  }) => Promise<void>;
  onUpdateRegion: (
    regionId: string,
    updates: {
      nameBn?: string;
      nameEn?: string;
      code?: string;
      address: string;
      officePhone?: string;
      adminName?: string;
      adminMobile?: string;
      defaultTokenHours: number;
      allowNegativeBalance?: boolean;
      isActive?: boolean;
    }
  ) => Promise<void>;
  onCreateStaff: (input: {
    staffCode?: string;
    mobile: string;
    password: string;
    customGoogleEmail?: string;
    name: string;
    designation?: string;
    role: UserRole;
    assignedRegionId: string;
    assignedDistrict?: string;
    canViewAllRegions: boolean;
    canViewAllDistricts: boolean;
    permissions: StaffPermissions;
  }) => Promise<void>;
  onUpdateStaff: (
    targetUser: StaffUser,
    updates: Partial<
      Pick<
        StaffUser,
        | 'staffCode'
        | 'name'
        | 'designation'
        | 'role'
        | 'assignedRegionId'
        | 'assignedDistrict'
        | 'canViewAllRegions'
        | 'canViewAllDistricts'
        | 'permissions'
        | 'isActive'
      >
    >
  ) => Promise<void>;
  onReplaceStaffCredentials: (
    oldUser: StaffUser,
    input: {
      newMobile: string;
      newPassword: string;
      newGoogleEmail?: string;
      newName?: string;
      staffCode?: string;
    }
  ) => Promise<void>;
  onSendStaffResetEmail: (email: string) => Promise<void>;
  onDeleteStaff: (targetUser: StaffUser) => Promise<void>;
  onDownloadBackupFirst: () => void;
  onRunCleanup: (options: {
    scope: 'region' | 'district' | 'central' | 'all';
    regionId?: string;
    regionIds?: string[];
    district?: string;
    categories: CleanupCategory[];
    cutoffDate?: string;
  }) => Promise<{ deletedDocs: number }>;
}

const DEFAULT_PERMS_BY_ROLE: Record<UserRole, StaffPermissions> = {
  super_admin: {
    canEditMembers: true,
    canCollectPayments: true,
    canRecordExpenses: true,
    canImportExport: true,
    canExportReports: true,
    canManageRoles: true,
    canShareWhatsApp: true,
  },
  central_staff: {
    canEditMembers: false,
    canCollectPayments: false,
    canRecordExpenses: false,
    canImportExport: false,
    canExportReports: true,
    canManageRoles: false,
    canShareWhatsApp: false,
  },
  regional_admin: {
    canEditMembers: true,
    canCollectPayments: true,
    canRecordExpenses: true,
    canImportExport: true,
    canExportReports: true,
    canManageRoles: true,
    canShareWhatsApp: false,
  },
  treasurer: {
    canEditMembers: false,
    canCollectPayments: true,
    canRecordExpenses: true,
    canImportExport: false,
    canExportReports: true,
    canManageRoles: false,
    canShareWhatsApp: false,
  },
  district_rep: {
    canEditMembers: false,
    canCollectPayments: false,
    canRecordExpenses: false,
    canImportExport: false,
    canExportReports: true,
    canManageRoles: false,
    canShareWhatsApp: false,
  },
};

const PERM_LABELS: Array<[keyof StaffPermissions, string, string]> = [
  ['canEditMembers', 'সদস্য এডিট', 'সদস্য'],
  ['canCollectPayments', 'কিস্তি আদায়', 'আদায়'],
  ['canRecordExpenses', 'ব্যয় এন্ট্রি', 'ব্যয়'],
  ['canImportExport', 'Excel ইম্পোর্ট', 'ইম্পোর্ট'],
  ['canExportReports', 'রিপোর্ট ডাউনলোড (Export)', 'এক্সপোর্ট'],
  ['canManageRoles', 'রোল নিয়ন্ত্রণ', 'রোল'],
  ['canShareWhatsApp', 'সদস্য হোয়াটসঅ্যাপ লিংক (শুধু সুপার অ্যাডমিন)', 'হোয়াটসঅ্যাপ'],
];

export const StaffAndOfficesPanel: React.FC<StaffAndOfficesPanelProps> = ({
  regions,
  currentRegion,
  staffList,
  isSuperAdmin,
  isRegionalAdmin,
  enableMemberWhatsAppShare,
  onToggleMemberWhatsAppShare,
  onCreateRegion,
  onUpdateRegion,
  onCreateStaff,
  onUpdateStaff,
  onReplaceStaffCredentials,
  onSendStaffResetEmail,
  onDeleteStaff,
  onDownloadBackupFirst,
  onRunCleanup,
}) => {
  // Region Creation Modal State
  const [showNewRegionForm, setShowNewRegionForm] = useState(false);
  const [newRegNameBn, setNewRegNameBn] = useState('');
  const [newRegNameEn, setNewRegNameEn] = useState('');
  const [newRegCode, setNewRegCode] = useState('');
  const [newRegAddress, setNewRegAddress] = useState('');
  const [newRegPhone, setNewRegPhone] = useState('');
  const [newRegHours, setNewRegHours] = useState('24');

  // Edit Region Settings
  const [editingRegion, setEditingRegion] = useState<Region | null>(null);
  const [editNameBn, setEditNameBn] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAdminName, setEditAdminName] = useState('');
  const [editAdminMobile, setEditAdminMobile] = useState('');
  const [editTokenHours, setEditTokenHours] = useState('24');
  const [editAllowNegative, setEditAllowNegative] = useState(false);
  const [editRegionActive, setEditRegionActive] = useState(true);

  // Staff Creation Form
  const [showNewStaff, setShowNewStaff] = useState(false);
  const [stStaffCode, setStStaffCode] = useState('');
  const [stName, setStName] = useState('');
  const [stDesignation, setStDesignation] = useState('');
  const [stMobile, setStMobile] = useState('');
  const [stPassword, setStPassword] = useState('');
  const [stGoogleEmail, setStGoogleEmail] = useState('');
  const [stRole, setStRole] = useState<UserRole>('district_rep');
  const [stRegionId, setStRegionId] = useState(currentRegion.id);
  const [stDistrict, setStDistrict] = useState('');
  const [stCanAllRegions, setStCanAllRegions] = useState(false);
  const [stCanAllDistricts, setStCanAllDistricts] = useState(false);
  const [stPerms, setStPerms] = useState<StaffPermissions>(DEFAULT_PERMS_BY_ROLE.district_rep);

  // Staff Edit Form
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [esStaffCode, setEsStaffCode] = useState('');
  const [esName, setEsName] = useState('');
  const [esDesignation, setEsDesignation] = useState('');
  const [esRole, setEsRole] = useState<UserRole>('district_rep');
  const [esRegionId, setEsRegionId] = useState('');
  const [esDistrict, setEsDistrict] = useState('');
  const [esCanAllRegions, setEsCanAllRegions] = useState(false);
  const [esCanAllDistricts, setEsCanAllDistricts] = useState(false);
  const [esPerms, setEsPerms] = useState<StaffPermissions>(DEFAULT_PERMS_BY_ROLE.district_rep);

  // Super Admin Credential Reset / Handover & Delete State
  const [credTarget, setCredTarget] = useState<StaffUser | null>(null);
  const [credNewMobile, setCredNewMobile] = useState('');
  const [credNewPassword, setCredNewPassword] = useState('');
  const [credNewEmail, setCredNewEmail] = useState('');
  const [credNewName, setCredNewName] = useState('');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [togglingGlobalWa, setTogglingGlobalWa] = useState(false);

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Keep stRegionId synced when user switches region in sidebar (unless central_staff)
  useEffect(() => {
    setStRegionId((prev) => (stRole === 'central_staff' ? 'all' : currentRegion.id || prev));
  }, [currentRegion.id, stRole]);

  const openEditRegion = (r: Region) => {
    setEditingRegion(r);
    setEditNameBn(r.nameBn || '');
    setEditNameEn(r.nameEn || '');
    setEditCode(r.code || '');
    setEditAddress(r.address || '');
    setEditPhone(r.officePhone || '');
    setEditAdminName(r.adminName || '');
    setEditAdminMobile(r.adminMobile || '');
    setEditTokenHours(String(r.defaultTokenHours || 24));
    setEditAllowNegative(Boolean(r.allowNegativeBalance));
    setEditRegionActive(r.isActive !== false);
    setErrorMsg('');
  };

  const handleSaveRegionEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRegion) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onUpdateRegion(editingRegion.id, {
        ...(isSuperAdmin
          ? {
              nameBn: editNameBn.trim() || editingRegion.nameBn,
              nameEn: editNameEn.trim() || editingRegion.nameEn,
              code: editCode.trim() || editingRegion.code,
              isActive: editRegionActive,
            }
          : {}),
        address: editAddress.trim(),
        officePhone: editPhone.trim(),
        adminName: editAdminName.trim(),
        adminMobile: editAdminMobile.trim(),
        defaultTokenHours: Number(editTokenHours) || 24,
        allowNegativeBalance: editAllowNegative,
      });
      setEditingRegion(null);
      setStatusMsg(`${editNameBn.trim() || editingRegion.nameBn}-এর তথ্য ও সেটিংস আপডেট হয়েছে।`);
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'অফিস আপডেট ব্যর্থ হয়েছে।'));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRegionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newRegNameBn.trim() || !newRegAddress.trim()) {
      setErrorMsg('নতুন অঞ্চল/অফিসের বাংলা নাম ও ঠিকানা দিন।');
      return;
    }
    setBusy(true);
    try {
      await onCreateRegion({
        nameBn: newRegNameBn.trim(),
        nameEn: newRegNameEn.trim() || newRegNameBn.trim(),
        code: newRegCode.trim() || `OFF-${regions.length + 1}`,
        address: newRegAddress.trim(),
        officePhone: newRegPhone.trim(),
        defaultTokenHours: Number(newRegHours) || 24,
      });
      setNewRegNameBn('');
      setNewRegNameEn('');
      setNewRegCode('');
      setNewRegAddress('');
      setNewRegPhone('');
      setShowNewRegionForm(false);
      setStatusMsg('নতুন অঞ্চল/অফিস সফলভাবে যুক্ত হয়েছে এবং সকল ফিল্টার ও সুইচারে সক্রিয় হয়েছে।');
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'নতুন অঞ্চল/অফিস যোগ করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (hasExtraMobileDigits(stMobile)) {
      setErrorMsg('মোবাইল নম্বরে ১১ ডিজিটের বেশি অঙ্ক রয়েছে। সঠিক ১১ ডিজিটের নম্বর দিন।');
      return;
    }
    const normMob = normalizeMobile(stMobile);
    if (!stName.trim()) {
      setErrorMsg('কর্মকর্তার নাম লিখুন।');
      return;
    }
    if (!isValidBDMobile(normMob)) {
      setErrorMsg('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (stPassword.trim().length < 6) {
      setErrorMsg('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (stRole === 'district_rep' && !stDistrict.trim() && !stCanAllDistricts) {
      setErrorMsg('জেলা প্রতিনিধির জন্য নির্ধারিত জেলার নাম নির্বাচন করুন।');
      return;
    }

    const isCentralRole = stRole === 'central_staff';
    const isRegionRole = stRole === 'regional_admin' || stRole === 'treasurer';
    setBusy(true);
    try {
      await onCreateStaff({
        ...(isSuperAdmin && stStaffCode.trim() ? { staffCode: stStaffCode.trim().toUpperCase() } : {}),
        mobile: normMob,
        password: stPassword.trim(),
        customGoogleEmail: stGoogleEmail.trim() || undefined,
        name: stName.trim(),
        designation: stDesignation.trim(),
        role: stRole,
        assignedRegionId: isCentralRole ? 'all' : isSuperAdmin ? stRegionId : currentRegion.id,
        assignedDistrict: isCentralRole || isRegionRole ? '' : stDistrict.trim(),
        canViewAllRegions: isCentralRole ? true : isSuperAdmin ? stCanAllRegions : false,
        canViewAllDistricts: isCentralRole || isRegionRole ? true : stCanAllDistricts,
        permissions: {
          ...stPerms,
          canShareWhatsApp: isSuperAdmin ? Boolean(stPerms.canShareWhatsApp) : false,
        },
      });
      setStStaffCode('');
      setStName('');
      setStDesignation('');
      setStMobile('');
      setStPassword('');
      setStGoogleEmail('');
      setStDistrict('');
      setShowNewStaff(false);
      setStatusMsg(`নতুন ইউজার (${normMob}) তৈরি হয়েছে।`);
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'ইউজার তৈরি করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  };

  const openEditStaff = (u: StaffUser) => {
    const isCentralRow = u.role === 'central_staff';
    const isRegionRow = u.role === 'regional_admin' || u.role === 'treasurer';
    setEditingStaff(u);
    setEsStaffCode(u.staffCode || '');
    setEsName(u.name || '');
    setEsDesignation(u.designation || '');
    setEsRole(u.role);
    setEsRegionId(isCentralRow ? 'all' : u.assignedRegionId);
    setEsDistrict(isCentralRow || isRegionRow ? '' : u.assignedDistrict || '');
    setEsCanAllRegions(isCentralRow ? true : Boolean(u.canViewAllRegions));
    setEsCanAllDistricts(isCentralRow || isRegionRow ? true : Boolean(u.canViewAllDistricts));
    setEsPerms({
      ...u.permissions,
      canExportReports: u.permissions.canExportReports ?? true,
      canShareWhatsApp: Boolean(u.permissions.canShareWhatsApp),
    });
    setCredTarget(null);
    setErrorMsg('');
  };

  const handleSaveStaffEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setErrorMsg('');
    if (!esName.trim()) {
      setErrorMsg('কর্মকর্তার নাম লিখুন।');
      return;
    }
    if (esRole === 'district_rep' && !esDistrict.trim() && !esCanAllDistricts) {
      setErrorMsg('জেলা প্রতিনিধির জন্য নির্ধারিত জেলার নাম নির্বাচন করুন।');
      return;
    }

    const effectiveRole = isSuperAdmin
      ? esRole
      : esRole === 'treasurer' || esRole === 'district_rep'
      ? esRole
      : editingStaff.role;
    const isCentralEdit = effectiveRole === 'central_staff';
    const isRegionEdit = effectiveRole === 'regional_admin' || effectiveRole === 'treasurer';
    const resolvedRegionId = isCentralEdit
      ? 'all'
      : isSuperAdmin
      ? esRegionId === 'all'
        ? currentRegion.id
        : esRegionId
      : editingStaff.assignedRegionId;

    setBusy(true);
    try {
      await onUpdateStaff(editingStaff, {
        ...(isSuperAdmin && esStaffCode.trim()
          ? { staffCode: esStaffCode.trim().toUpperCase() }
          : {}),
        name: esName.trim(),
        designation: esDesignation.trim(),
        role: effectiveRole,
        assignedRegionId: resolvedRegionId,
        assignedDistrict: isCentralEdit || isRegionEdit ? '' : esDistrict.trim(),
        canViewAllRegions: isCentralEdit
          ? true
          : isSuperAdmin
          ? esCanAllRegions
          : editingStaff.canViewAllRegions,
        canViewAllDistricts: isCentralEdit || isRegionEdit ? true : esCanAllDistricts,
        permissions: {
          ...esPerms,
          canShareWhatsApp: isSuperAdmin
            ? Boolean(esPerms.canShareWhatsApp)
            : Boolean(editingStaff.permissions.canShareWhatsApp),
        },
      });
      setEditingStaff(null);
      setStatusMsg(`${esName.trim()}-এর তথ্য ও অনুমতি হালনাগাদ হয়েছে।`);
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'ব্যবহারকারীর তথ্য আপডেট করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  };

  const handleQuickUpdateStaff = async (
    targetUser: StaffUser,
    updates: Parameters<StaffAndOfficesPanelProps['onUpdateStaff']>[1]
  ) => {
    setErrorMsg('');
    setBusyUid(targetUser.uid);
    try {
      await onUpdateStaff(targetUser, updates);
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'অনুমতি পরিবর্তন করা যায়নি।'));
    } finally {
      setBusyUid(null);
    }
  };

  const openCredModal = (u: StaffUser) => {
    setCredTarget(u);
    setCredNewMobile(u.mobile);
    setCredNewPassword('');
    setCredNewEmail(u.email && !u.email.endsWith('@sesip-welfare.app') ? u.email : '');
    setCredNewName(u.name);
    setEditingStaff(null);
    setErrorMsg('');
  };

  const handleSendResetEmail = async () => {
    if (!credTarget) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await onSendStaffResetEmail(credTarget.email);
      setStatusMsg(`${credTarget.name} (${credTarget.email})-এ পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।`);
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'পাসওয়ার্ড রিসেট ইমেইল পাঠানো যায়নি।'));
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credTarget) return;
    setErrorMsg('');
    const normMob = normalizeMobile(credNewMobile);
    if (!isValidBDMobile(normMob)) {
      setErrorMsg('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।');
      return;
    }
    if (credNewPassword.trim().length < 6) {
      setErrorMsg('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    setBusy(true);
    try {
      await onReplaceStaffCredentials(credTarget, {
        newMobile: normMob,
        newPassword: credNewPassword.trim(),
        newGoogleEmail: credNewEmail.trim() || undefined,
        newName: credNewName.trim() || credTarget.name,
        staffCode: credTarget.staffCode,
      });
      setCredTarget(null);
      setStatusMsg(
        `নতুন লগইন (${normMob}) সফলভাবে সক্রিয় হয়েছে এবং পুরনো লগইন স্বয়ংক্রিয়ভাবে বাতিল করা হয়েছে।`
      );
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'লগইন তথ্য পরিবর্তন করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteStaffConfirm = async (u: StaffUser) => {
    setErrorMsg('');
    setBusyUid(u.uid);
    try {
      await onDeleteStaff(u);
      setConfirmDeleteUid(null);
      setStatusMsg(`${u.name} (${u.mobile})-এর স্টাফ অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলা হয়েছে।`);
    } catch (err: unknown) {
      setErrorMsg(formatFriendlyError(err, 'ব্যবহারকারী মুছে ফেলা যায়নি।'));
    } finally {
      setBusyUid(null);
    }
  };

  const activeRegionCount = regions.filter((r) => r.isActive !== false).length;

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg('')}
            className="text-emerald-700 hover:underline cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 leading-relaxed flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-red-700 hover:underline shrink-0 cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      )}

      {/* Section A: Dynamic Regions / Offices */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-teal-700" />
              <span>অঞ্চল ও অফিস তালিকা ({activeRegionCount}টি সক্রিয় ইউনিট)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              প্রতিটি অঞ্চল ও থানা মাধ্যমিক অফিসের আলাদা ঠিকানা, ফরম্যাট ও ডিফল্ট হোয়াটসঅ্যাপ মেয়াদ
            </p>
          </div>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setShowNewRegionForm(!showNewRegionForm)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন অঞ্চল / অফিস যোগ করুন</span>
            </button>
          )}
        </div>

        {showNewRegionForm && isSuperAdmin && (
          <form
            onSubmit={handleCreateRegionSubmit}
            className="mb-6 rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3"
          >
            <h3 className="text-xs font-semibold text-slate-900">
              ডাইনামিকভাবে নতুন অফিস/অঞ্চল যুক্ত করুন
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newRegNameBn}
                onChange={(e) => setNewRegNameBn(e.target.value)}
                placeholder="বাংলা নাম (যেমন: গাজীপুর জেলা অফিস)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newRegNameEn}
                onChange={(e) => setNewRegNameEn(e.target.value)}
                placeholder="English Name (for ID slug)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newRegCode}
                onChange={(e) => setNewRegCode(e.target.value)}
                placeholder="অফিস কোড (যেমন: GAZ-11)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-num"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={newRegAddress}
                onChange={(e) => setNewRegAddress(e.target.value)}
                placeholder="অফিসের পূর্ণ ঠিকানা"
                className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newRegPhone}
                  onChange={(e) => setNewRegPhone(e.target.value)}
                  placeholder="অফিস ফোন"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-num"
                />
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={newRegHours}
                  onChange={(e) => setNewRegHours(e.target.value)}
                  title="ডিফল্ট লিংক মেয়াদ (ঘণ্টা)"
                  className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-mono-num"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewRegionForm(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                {busy ? 'যুক্ত হচ্ছে...' : 'অফিস তৈরি করুন'}
              </button>
            </div>
          </form>
        )}

        {editingRegion && (
          <form
            onSubmit={handleSaveRegionEdit}
            className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                সম্পাদনা: {editingRegion.nameBn} ({editingRegion.code})
              </h3>
              <button
                type="button"
                onClick={() => setEditingRegion(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isSuperAdmin && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">অঞ্চল/অফিসের বাংলা নাম</label>
                  <input
                    type="text"
                    required
                    value={editNameBn}
                    onChange={(e) => setEditNameBn(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">English Name</label>
                  <input
                    type="text"
                    required
                    value={editNameEn}
                    onChange={(e) => setEditNameEn(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">অফিস কোড</label>
                  <input
                    type="text"
                    required
                    value={editCode}
                    onChange={(e) => setEditCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">অফিসের ঠিকানা</label>
                <input
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">অফিস ফোন নম্বর</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">আঞ্চলিক/অফিস অ্যাডমিনের নাম</label>
                <input
                  type="text"
                  value={editAdminName}
                  onChange={(e) => setEditAdminName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">অ্যাডমিন মোবাইল</label>
                  <input
                    type="text"
                    value={editAdminMobile}
                    onChange={(e) => setEditAdminMobile(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">ডিফল্ট লিংক মেয়াদ (ঘণ্টা)</label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    value={editTokenHours}
                    onChange={(e) => setEditTokenHours(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAllowNegative}
                  onChange={(e) => setEditAllowNegative(e.target.checked)}
                  className="rounded border-amber-400 text-amber-700"
                />
                <span>নেগেটিভ ব্যালেন্স (বকেয়া থাকা অবস্থাতেও ব্যয় অনুমোদন) চালু করুন</span>
              </label>

              {isSuperAdmin && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editRegionActive}
                    onChange={(e) => setEditRegionActive(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700"
                  />
                  <span>অফিসটি বর্তমানে সক্রিয় রয়েছে</span>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRegion(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                {busy ? 'সংরক্ষণ হচ্ছে...' : 'আপডেট সংরক্ষণ'}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-2.5 px-3 font-medium">কোড</th>
                <th className="py-2.5 px-3 font-medium">অঞ্চল / অফিসের নাম</th>
                <th className="py-2.5 px-3 font-medium">ঠিকানা</th>
                <th className="py-2.5 px-3 font-medium">অ্যাডমিন ও মোবাইল</th>
                <th className="py-2.5 px-3 font-medium text-right">লিংক মেয়াদ</th>
                <th className="py-2.5 px-3 font-medium text-right">সম্পাদনা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {regions.map((r) => {
                const canEditThis = isSuperAdmin || (isRegionalAdmin && r.id === currentRegion.id);
                return (
                  <tr key={r.id} className={r.isActive === false ? 'bg-slate-50/70 opacity-75' : 'hover:bg-slate-50/70'}>
                    <td className="py-2.5 px-3 font-mono-num text-slate-500">{r.code}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {r.nameBn}
                      {r.id === currentRegion.id && (
                        <span className="ml-2 text-[11px] font-normal text-teal-700">· নির্বাচিত</span>
                      )}
                      {r.allowNegativeBalance && (
                        <span className="ml-2 text-[10px] font-normal text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                          নেগেটিভ ব্যালেন্স চালু
                        </span>
                      )}
                      {r.isActive === false && (
                        <span className="ml-2 text-[11px] font-normal text-amber-700">· নিষ্ক্রিয়</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">{r.address || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {r.adminName || '—'}{' '}
                      {r.adminMobile ? <span className="font-mono-num">({r.adminMobile})</span> : ''}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-slate-700">
                      {r.defaultTokenHours || 24} ঘণ্টা
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {canEditThis ? (
                        <button
                          type="button"
                          onClick={() => openEditRegion(r)}
                          className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-medium cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>এডিট</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section B: Role-Based Staff & Permissions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-teal-700" />
              <span>ব্যবহারকারী, রোল ও অনুমোদন নিয়ন্ত্রণ</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              অঞ্চল অ্যাডমিন, কোষাধ্যক্ষ ও জেলা প্রতিনিধিদের মোবাইল আইডি, পাসওয়ার্ড ও অনুমতির সীমানা নির্ধারণ করুন
            </p>
          </div>

          {(isSuperAdmin || isRegionalAdmin) && (
            <button
              type="button"
              onClick={() => setShowNewStaff(!showNewStaff)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>নতুন কর্মকর্তা / প্রতিনিধি যোগ</span>
            </button>
          )}
        </div>

        {/* Super Admin Global Switch for Member WhatsApp Report Link Sharing */}
        {isSuperAdmin && (
          <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  enableMemberWhatsAppShare
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <MessageCircle className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  ব্যক্তিগত সদস্যের হোয়াটসঅ্যাপ রিপোর্ট লিংক শেয়ারিং (সারা দেশের গ্লোবাল সুইচ)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  কেন্দ্রীয় সিদ্ধান্ত অনুযায়ী এটি চালু/বন্ধ রাখুন। চালু করলে কেবল যাঁদের নিচে <strong className="text-slate-800">“হোয়াটসঅ্যাপ”</strong> অনুমতি অন করা আছে তাঁরাই লিংক পাঠাতে পারবেন।
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={togglingGlobalWa}
              onClick={async () => {
                setErrorMsg('');
                setTogglingGlobalWa(true);
                try {
                  await onToggleMemberWhatsAppShare(!enableMemberWhatsAppShare);
                  setStatusMsg(
                    !enableMemberWhatsAppShare
                      ? 'সারা দেশে সদস্যের হোয়াটসঅ্যাপ রিপোর্ট লিংক শেয়ারিং চালু করা হয়েছে।'
                      : 'সারা দেশে সদস্যের হোয়াটসঅ্যাপ রিপোর্ট লিংক শেয়ারিং বন্ধ করা হয়েছে।'
                  );
                } catch (err: unknown) {
                  setErrorMsg(formatFriendlyError(err, 'সেটিং পরিবর্তন করা যায়নি।'));
                } finally {
                  setTogglingGlobalWa(false);
                }
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold border cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                enableMemberWhatsAppShare
                  ? 'border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>
                {togglingGlobalWa
                  ? 'পরিবর্তন হচ্ছে...'
                  : enableMemberWhatsAppShare
                  ? 'গ্লোবাল হোয়াটসঅ্যাপ শেয়ার: চালু (বন্ধ করতে ক্লিক)'
                  : 'গ্লোবাল হোয়াটসঅ্যাপ শেয়ার: বন্ধ (চালু করতে ক্লিক)'}
              </span>
            </button>
          </div>
        )}

        {showNewStaff && (
          <form
            onSubmit={handleCreateStaffSubmit}
            className="mb-6 rounded-xl border border-teal-200 bg-teal-50/30 p-4 space-y-4"
          >
            <h3 className="text-xs font-semibold text-slate-900">
              নতুন স্টাফ/প্রতিনিধি অ্যাকাউন্ট তৈরি
            </h3>

            <div className={`grid grid-cols-1 gap-3 ${isSuperAdmin ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
              {isSuperAdmin && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    অ্যাডমিন আইডি কোড (ঐচ্ছিক, শুধু সুপার অ্যাডমিন দেখবেন)
                  </label>
                  <input
                    type="text"
                    value={stStaffCode}
                    onChange={(e) => setStStaffCode(e.target.value)}
                    placeholder="ফাঁকা রাখলে স্বয়ংক্রিয় ADM-..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num uppercase"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">নাম *</label>
                <input
                  type="text"
                  required
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  placeholder="কর্মকর্তার নাম"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  মোবাইল নম্বর (ইউজার আইডি) *
                </label>
                <input
                  type="text"
                  required
                  value={stMobile}
                  onChange={(e) => setStMobile(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  নির্ধারিত পাসওয়ার্ড *
                </label>
                <input
                  type="text"
                  required
                  value={stPassword}
                  onChange={(e) => setStPassword(e.target.value)}
                  placeholder="কমপক্ষে ৬ অক্ষর"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">রোল</label>
                <select
                  value={stRole}
                  onChange={(e) => {
                    const r = e.target.value as UserRole;
                    setStRole(r);
                    setStPerms(DEFAULT_PERMS_BY_ROLE[r]);
                    if (r === 'central_staff') {
                      setStRegionId('all');
                      setStDistrict('');
                      setStCanAllRegions(true);
                      setStCanAllDistricts(true);
                    } else if (r === 'regional_admin' || r === 'treasurer') {
                      setStRegionId(currentRegion.id);
                      setStDistrict('');
                      setStCanAllRegions(false);
                      setStCanAllDistricts(true);
                    } else {
                      setStRegionId(currentRegion.id);
                      setStCanAllRegions(false);
                      setStCanAllDistricts(false);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {isSuperAdmin && <option value="central_staff">কেন্দ্রীয় কর্মকর্তা / প্যানেল</option>}
                  {isSuperAdmin && <option value="regional_admin">অঞ্চল/অফিস অ্যাডমিন</option>}
                  <option value="treasurer">কোষাধ্যক্ষ</option>
                  <option value="district_rep">জেলা প্রতিনিধি</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  নির্ধারিত অঞ্চল / অফিস
                </label>
                <select
                  disabled={!isSuperAdmin || stRole === 'central_staff'}
                  value={stRole === 'central_staff' ? 'all' : stRegionId}
                  onChange={(e) => {
                    const nextReg = e.target.value;
                    setStRegionId(nextReg);
                    if (stDistrict && !getDistrictsForRegion(nextReg).includes(stDistrict)) {
                      setStDistrict('');
                    }
                  }}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-700"
                >
                  {stRole === 'central_staff' && (
                    <option value="all">সকল অঞ্চল / কেন্দ্রীয় (সব অঞ্চল)</option>
                  )}
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nameBn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  দায়িত্বপ্রাপ্ত জেলা
                </label>
                <select
                  disabled={stRole !== 'district_rep'}
                  value={stRole === 'district_rep' ? stDistrict : ''}
                  onChange={(e) => setStDistrict(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-600"
                >
                  <option value="">
                    {stRole === 'central_staff'
                      ? 'সকল জেলা (কেন্দ্রীয় আওতা)'
                      : stRole === 'regional_admin' || stRole === 'treasurer'
                      ? 'সকল জেলা (অঞ্চল পর্যায়)'
                      : '— উল্লেখ করা হয়নি / জেলা নির্বাচন করুন —'}
                  </option>
                  {getDistrictsForRegion(
                    stRole === 'central_staff' ? 'all' : stRegionId,
                    [stDistrict]
                  ).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">পদবি (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={stDesignation}
                  onChange={(e) => setStDesignation(e.target.value)}
                  placeholder="যেমন: কোষাধ্যক্ষ / সহকারী"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Google Email (ঐচ্ছিক)
                </label>
                <input
                  type="email"
                  value={stGoogleEmail}
                  onChange={(e) => setStGoogleEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700">
              {isSuperAdmin && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={stRole === 'central_staff'}
                    checked={stRole === 'central_staff' ? true : stCanAllRegions}
                    onChange={(e) => setStCanAllRegions(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700"
                  />
                  <span>সকল অঞ্চল/অফিসের হিসাব দেখতে পারবেন</span>
                </label>
              )}
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={stRole !== 'district_rep'}
                  checked={stRole !== 'district_rep' ? true : stCanAllDistricts}
                  onChange={(e) => setStCanAllDistricts(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>নিজ অঞ্চলের সকল জেলার হিসাব দেখতে পারবেন</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 pt-2 border-t border-teal-200/70 text-[11px]">
              {PERM_LABELS.filter(([k]) => isSuperAdmin || k !== 'canShareWhatsApp').map(
                ([permKey, label]) => (
                  <label key={permKey} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(stPerms[permKey])}
                      onChange={(e) => setStPerms({ ...stPerms, [permKey]: e.target.checked })}
                      className="rounded border-slate-300 text-teal-700"
                    />
                    <span>{label}</span>
                  </label>
                )
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewStaff(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{busy ? 'তৈরি হচ্ছে...' : 'ইউজার সংরক্ষণ করুন'}</span>
              </button>
            </div>
          </form>
        )}

        {editingStaff && (
          <form
            onSubmit={handleSaveStaffEdit}
            className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                কর্মকর্তা সম্পাদনা: {editingStaff.name} ({editingStaff.mobile})
              </h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${
                isSuperAdmin ? 'lg:grid-cols-6' : 'lg:grid-cols-5'
              }`}
            >
              {isSuperAdmin && (
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    অ্যাডমিন আইডি কোড
                  </label>
                  <input
                    type="text"
                    value={esStaffCode}
                    onChange={(e) => setEsStaffCode(e.target.value)}
                    placeholder="ADM-101"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-num uppercase"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">নাম *</label>
                <input
                  type="text"
                  required
                  value={esName}
                  onChange={(e) => setEsName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">পদবি</label>
                <input
                  type="text"
                  value={esDesignation}
                  onChange={(e) => setEsDesignation(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">রোল</label>
                <select
                  value={esRole}
                  onChange={(e) => {
                    const r = e.target.value as UserRole;
                    setEsRole(r);
                    if (r === 'central_staff') {
                      setEsRegionId('all');
                      setEsDistrict('');
                      setEsCanAllRegions(true);
                      setEsCanAllDistricts(true);
                    } else if (r === 'regional_admin' || r === 'treasurer') {
                      if (esRegionId === 'all') setEsRegionId(currentRegion.id);
                      setEsDistrict('');
                      setEsCanAllDistricts(true);
                    } else {
                      if (esRegionId === 'all') setEsRegionId(currentRegion.id);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {isSuperAdmin && <option value="central_staff">কেন্দ্রীয় কর্মকর্তা / প্যানেল</option>}
                  {isSuperAdmin && <option value="regional_admin">অঞ্চল/অফিস অ্যাডমিন</option>}
                  <option value="treasurer">কোষাধ্যক্ষ</option>
                  <option value="district_rep">জেলা প্রতিনিধি</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">নির্ধারিত অঞ্চল</label>
                <select
                  disabled={!isSuperAdmin || esRole === 'central_staff'}
                  value={esRole === 'central_staff' ? 'all' : esRegionId}
                  onChange={(e) => {
                    const nextReg = e.target.value;
                    setEsRegionId(nextReg);
                    if (esDistrict && !getDistrictsForRegion(nextReg).includes(esDistrict)) {
                      setEsDistrict('');
                    }
                  }}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-700"
                >
                  {esRole === 'central_staff' && (
                    <option value="all">সকল অঞ্চল / কেন্দ্রীয় (সব অঞ্চল)</option>
                  )}
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nameBn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">দায়িত্বপ্রাপ্ত জেলা</label>
                <select
                  disabled={esRole !== 'district_rep'}
                  value={esRole === 'district_rep' ? esDistrict : ''}
                  onChange={(e) => setEsDistrict(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-600"
                >
                  <option value="">
                    {esRole === 'central_staff'
                      ? 'সকল জেলা (কেন্দ্রীয় আওতা)'
                      : esRole === 'regional_admin' || esRole === 'treasurer'
                      ? 'সকল জেলা (অঞ্চল পর্যায়)'
                      : '— উল্লেখ করা হয়নি / জেলা নির্বাচন করুন —'}
                  </option>
                  {getDistrictsForRegion(
                    esRole === 'central_staff' ? 'all' : esRegionId,
                    [esDistrict]
                  ).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-slate-700">
              {isSuperAdmin && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={esRole === 'central_staff'}
                    checked={esRole === 'central_staff' ? true : esCanAllRegions}
                    onChange={(e) => setEsCanAllRegions(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700"
                  />
                  <span>সকল অঞ্চল/অফিসের হিসাব দেখতে পারবেন</span>
                </label>
              )}
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={esRole !== 'district_rep'}
                  checked={esRole !== 'district_rep' ? true : esCanAllDistricts}
                  onChange={(e) => setEsCanAllDistricts(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>নিজ অঞ্চলের সকল জেলার হিসাব দেখতে পারবেন</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-200 text-[11px]">
              {PERM_LABELS.filter(([k]) => isSuperAdmin || k !== 'canShareWhatsApp').map(
                ([permKey, label]) => (
                  <label key={permKey} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(esPerms[permKey])}
                      onChange={(e) => setEsPerms({ ...esPerms, [permKey]: e.target.checked })}
                      className="rounded border-slate-300 text-teal-700"
                    />
                    <span>{label}</span>
                  </label>
                )
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                {busy ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}
              </button>
            </div>
          </form>
        )}

        {/* Super Admin Credential Reset / Seat Handover Form */}
        {isSuperAdmin && credTarget && (
          <div className="mb-6 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-indigo-700" />
                  <span>
                    পাসওয়ার্ড ও লগইন নিয়ন্ত্রণ / দায়িত্ব হস্তান্তর: {credTarget.name} (
                    {credTarget.mobile}
                    {credTarget.staffCode ? ` · কোড: ${credTarget.staffCode}` : ''})
                  </span>
                </h3>
                <p className="text-[11px] text-indigo-800 mt-0.5">
                  নিরাপত্তার স্বার্থে পুরনো পাসওয়ার্ড দেখা যায় না। নিচের যেকোনো পদ্ধতিতে নতুন পাসওয়ার্ড/লগইন দিন:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCredTarget(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {credTarget.email && !credTarget.email.endsWith('@sesip-welfare.app') && (
              <div className="rounded-lg border border-indigo-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-700">
                  <p className="font-semibold">১) ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠান</p>
                  <p className="text-[11px] text-slate-500 font-mono-num">{credTarget.email}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSendResetEmail}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer disabled:opacity-60"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>রিসেট ইমেইল পাঠান</span>
                </button>
              </div>
            )}

            <form
              onSubmit={handleReplaceCredentialsSubmit}
              className="rounded-lg border border-indigo-200 bg-white p-3.5 space-y-3"
            >
              <p className="text-xs font-semibold text-slate-900">
                ২) নতুন মোবাইল / Gmail ও নতুন পাসওয়ার্ড সেট করুন (পুরনো লগইন স্বয়ংক্রিয়ভাবে বাতিল হবে)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">নতুন কর্মকর্তার নাম</label>
                  <input
                    type="text"
                    value={credNewName}
                    onChange={(e) => setCredNewName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    নতুন মোবাইল নম্বর (১১ ডিজিট) *
                  </label>
                  <input
                    type="text"
                    required
                    value={credNewMobile}
                    onChange={(e) => setCredNewMobile(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    নতুন পাসওয়ার্ড *
                  </label>
                  <input
                    type="text"
                    required
                    value={credNewPassword}
                    onChange={(e) => setCredNewPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষর"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    নতুন Gmail (ঐচ্ছিক)
                  </label>
                  <input
                    type="email"
                    value={credNewEmail}
                    onChange={(e) => setCredNewEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                দ্রষ্টব্য: একই মোবাইল নম্বরে রিসেট করতে হলে আলাদা Gmail দিন অথবা ব্যবহারকারী লগইন অবস্থায় সাইডবারের “পাসওয়ার্ড বদল” ব্যবহার করবেন।
                তাৎক্ষণিক হস্তান্তর বা ডিলিট করলে পোর্টাল প্রবেশাধিকার সঙ্গে সঙ্গে বন্ধ হবে এবং অ্যাডমিন কোড (
                <span className="font-mono-num">{credTarget.staffCode || 'স্বয়ংক্রিয়'}</span>) অক্ষত থাকবে।
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCredTarget(null)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'প্রক্রিয়াকরণ...' : 'নতুন পাসওয়ার্ড/হস্তান্তর নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-2.5 px-3 font-medium">নাম ও রোল</th>
                {isSuperAdmin && <th className="py-2.5 px-3 font-medium">আইডি কোড</th>}
                <th className="py-2.5 px-3 font-medium">মোবাইল ও লগইন আইডি</th>
                <th className="py-2.5 px-3 font-medium">অঞ্চল / জেলা</th>
                <th className="py-2.5 px-3 font-medium">সকল অঞ্চল / জেলা দেখা</th>
                <th className="py-2.5 px-3 font-medium">আর্থিক ও এডিট অনুমতি</th>
                <th className="py-2.5 px-3 font-medium text-right">স্ট্যাটাস ও সম্পাদনা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffList.length === 0 ? (
                <tr>
                  <td colSpan={isSuperAdmin ? 7 : 6} className="py-8 text-center text-slate-500">
                    এখনো কোনো আঞ্চলিক কর্মকর্তা বা জেলা প্রতিনিধি যুক্ত করা হয়নি।
                  </td>
                </tr>
              ) : (
                staffList.map((u) => {
                  const isCentralRow = u.role === 'central_staff' || u.assignedRegionId === 'all';
                  const isRegionLevelRow = u.role === 'regional_admin' || u.role === 'treasurer';
                  const regName = isCentralRow
                    ? 'সকল অঞ্চল (কেন্দ্রীয়)'
                    : regions.find((r) => r.id === u.assignedRegionId)?.nameBn || u.assignedRegionId;
                  const canManageRow =
                    isSuperAdmin || (u.role !== 'regional_admin' && u.role !== 'super_admin' && u.role !== 'central_staff');
                  const rowBusy = busyUid === u.uid;
                  const displayCode = u.staffCode || `ADM-${u.uid.slice(0, 4).toUpperCase()}`;

                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-slate-900">{u.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {ROLE_LABELS[u.role]}
                          {u.designation ? ` · ${u.designation}` : ''}
                        </p>
                      </td>
                      {isSuperAdmin && (
                        <td className="py-2.5 px-3 font-mono-num text-[11px] text-indigo-800 font-semibold whitespace-nowrap">
                          {displayCode}
                        </td>
                      )}
                      <td className="py-2.5 px-3">
                        <p className="font-mono-num text-slate-800">{u.mobile}</p>
                        {u.email && !u.email.endsWith('@sesip-welfare.app') ? (
                          <p className="text-[10px] text-indigo-700 font-mono-num break-all">
                            {u.email}
                          </p>
                        ) : (
                          <p className="text-[10px] text-slate-500">মোবাইল লগইন</p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {regName}
                        {!isCentralRow && !isRegionLevelRow && u.assignedDistrict
                          ? ` · ${u.assignedDistrict}`
                          : ''}
                      </td>
                      <td className="py-2.5 px-3 space-x-1.5">
                        {isCentralRow ? (
                          <span className="inline-block rounded px-2 py-0.5 text-[11px] font-medium border border-teal-300 bg-teal-50 text-teal-800">
                            সকল অঞ্চল ও জেলা (কেন্দ্রীয়)
                          </span>
                        ) : isRegionLevelRow ? (
                          <>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                disabled={!canManageRow || rowBusy}
                                onClick={() =>
                                  handleQuickUpdateStaff(u, { canViewAllRegions: !u.canViewAllRegions })
                                }
                                className={`rounded px-2 py-0.5 text-[11px] font-medium border cursor-pointer disabled:opacity-50 ${
                                  u.canViewAllRegions
                                    ? 'border-teal-300 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white text-slate-500'
                                }`}
                              >
                                {u.canViewAllRegions ? 'সকল অঞ্চল: চালু' : 'সকল অঞ্চল: বন্ধ'}
                              </button>
                            )}
                            <span className="inline-block rounded px-2 py-0.5 text-[11px] font-medium border border-teal-200 bg-teal-50/60 text-teal-800">
                              সকল জেলা (অঞ্চল)
                            </span>
                          </>
                        ) : (
                          <>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                disabled={!canManageRow || rowBusy}
                                onClick={() =>
                                  handleQuickUpdateStaff(u, { canViewAllRegions: !u.canViewAllRegions })
                                }
                                className={`rounded px-2 py-0.5 text-[11px] font-medium border cursor-pointer disabled:opacity-50 ${
                                  u.canViewAllRegions
                                    ? 'border-teal-300 bg-teal-50 text-teal-800'
                                    : 'border-slate-200 bg-white text-slate-500'
                                }`}
                              >
                                {u.canViewAllRegions ? 'সকল অঞ্চল: চালু' : 'সকল অঞ্চল: বন্ধ'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!canManageRow || rowBusy}
                              onClick={() =>
                                handleQuickUpdateStaff(u, { canViewAllDistricts: !u.canViewAllDistricts })
                              }
                              className={`rounded px-2 py-0.5 text-[11px] font-medium border cursor-pointer disabled:opacity-50 ${
                                u.canViewAllDistricts
                                  ? 'border-teal-300 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 bg-white text-slate-500'
                              }`}
                            >
                              {u.canViewAllDistricts ? 'সকল জেলা: চালু' : 'শুধু নিজ জেলা'}
                            </button>
                          </>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap gap-1">
                          {PERM_LABELS.map(([k, , shortLbl]) => {
                            const isWaPerm = k === 'canShareWhatsApp';
                            const activeVal =
                              k === 'canExportReports'
                                ? (u.permissions[k] ?? true)
                                : Boolean(u.permissions[k]);
                            const permDisabled =
                              !canManageRow || rowBusy || (isWaPerm && !isSuperAdmin);
                            return (
                              <button
                                key={k}
                                type="button"
                                disabled={permDisabled}
                                title={
                                  isWaPerm && !isSuperAdmin
                                    ? 'সদস্য হোয়াটসঅ্যাপ লিংক অনুমতি শুধু সুপার অ্যাডমিন নিয়ন্ত্রণ করতে পারবেন'
                                    : undefined
                                }
                                onClick={() =>
                                  handleQuickUpdateStaff(u, {
                                    permissions: { ...u.permissions, [k]: !activeVal },
                                  })
                                }
                                className={`rounded px-2 py-0.5 text-[11px] border cursor-pointer disabled:opacity-50 ${
                                  activeVal
                                    ? isWaPerm
                                      ? 'border-teal-300 bg-teal-50 text-teal-800 font-medium'
                                      : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : 'border-slate-200 bg-slate-50 text-slate-400'
                                }`}
                              >
                                {shortLbl}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-2">
                        {canManageRow ? (
                          <>
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => openEditStaff(u)}
                              className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-medium cursor-pointer disabled:opacity-50"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>এডিট</span>
                            </button>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => openCredModal(u)}
                                className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900 font-medium cursor-pointer disabled:opacity-50"
                                title="পাসওয়ার্ড পরিবর্তন বা নতুন নম্বরে দায়িত্ব হস্তান্তর"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>পাসওয়ার্ড</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={rowBusy}
                              onClick={() => handleQuickUpdateStaff(u, { isActive: !u.isActive })}
                              className={`rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-50 ${
                                u.isActive
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-red-50 text-red-700 border border-red-200'
                              }`}
                            >
                              {u.isActive ? 'সক্রিয়' : 'স্থগিত'}
                            </button>
                            {isSuperAdmin &&
                              (confirmDeleteUid === u.uid ? (
                                <span className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    disabled={rowBusy}
                                    onClick={() => handleDeleteStaffConfirm(u)}
                                    className="rounded bg-red-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-700 cursor-pointer"
                                  >
                                    নিশ্চিত মুছুন
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUid(null)}
                                    className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600 cursor-pointer"
                                  >
                                    বাতিল
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={() => setConfirmDeleteUid(u.uid)}
                                  className="inline-flex items-center gap-1 text-red-600 hover:text-red-800 font-medium cursor-pointer disabled:opacity-50"
                                  title="অ্যাডমিন/স্টাফ অ্যাকাউন্ট স্থায়ীভাবে মুছুন"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>মুছুন</span>
                                </button>
                              ))}
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400">সুরক্ষিত অ্যাডমিন</span>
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

      {/* Section C: Super Admin Test/Wrong Data Reset Center */}
      {isSuperAdmin && (
        <SuperAdminResetPanel
          regions={regions}
          activeRegionId={currentRegion.id}
          onDownloadBackupFirst={onDownloadBackupFirst}
          onRunCleanup={onRunCleanup}
        />
      )}
    </div>
  );
};
