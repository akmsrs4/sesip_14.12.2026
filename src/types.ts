export type UserRole =
  | 'super_admin'
  | 'central_staff'
  | 'regional_admin'
  | 'treasurer'
  | 'district_rep';

export interface StaffPermissions {
  canEditMembers: boolean;
  canCollectPayments: boolean;
  canRecordExpenses: boolean;
  canImportExport: boolean;
  canManageRoles: boolean;
  canExportReports?: boolean;
  canShareWhatsApp?: boolean;
}

export interface StaffUser {
  uid: string;
  staffCode?: string;
  mobile: string;
  email: string;
  name: string;
  designation?: string;
  role: UserRole;
  assignedRegionId: string;
  assignedDistrict?: string;
  canViewAllRegions: boolean;
  canViewAllDistricts: boolean;
  permissions: StaffPermissions;
  isActive: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Region {
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  address: string;
  officePhone?: string;
  adminName?: string;
  adminMobile?: string;
  defaultTokenHours: number;
  allowNegativeBalance?: boolean;
  sortOrder: number;
  isActive: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MemberStatus = 'active' | 'transferred' | 'inactive';

export interface Member {
  id: string;
  regionId: string;
  serialNo?: string;
  writNo?: string;
  name: string;
  designation?: string;
  workplace?: string;
  mobile: string;
  whatsappMobile?: string;
  email?: string;
  district: string;
  upazila?: string;
  homeDistrict?: string;
  openingBalance: number;
  status: MemberStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedByUid: string;
}

export interface InstallmentCycle {
  id: string;
  regionId: string;
  title: string;
  amountPerMember: number;
  dueDate: string; // YYYY-MM-DD
  description?: string;
  isActive: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentMethod = 'bkash' | 'nagad' | 'bank' | 'cash' | 'rocket' | 'other';
export type PaymentEntryType = 'payment' | 'reversal';

export interface PaymentEntry {
  id: string;
  regionId: string;
  memberId: string;
  memberName: string;
  memberMobile: string;
  memberDistrict: string;
  cycleId: string;
  cycleTitle: string;
  amount: number;
  entryType: PaymentEntryType;
  reversedPaymentId?: string;
  reversalReason?: string;
  receiptNo: string;
  paymentMethod: PaymentMethod;
  paymentDate: string; // YYYY-MM-DD
  note?: string;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
}

export type ExpenseScope = 'region' | 'district';

export type ExpenseCategory =
  | 'lawyer_fee'
  | 'court_fee'
  | 'documentation'
  | 'travel'
  | 'office'
  | 'other';

export interface ExpenseEntry {
  id: string;
  regionId: string;
  scope?: ExpenseScope;
  district?: string;
  voucherNo: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  expenseDate: string; // YYYY-MM-DD
  paidTo?: string;
  note?: string;
  isReversed: boolean;
  reversalReason?: string;
  reversedByUid?: string;
  reversedByName?: string;
  reversedAt?: unknown;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
}

export type TransferDirection = 'district_to_region' | 'region_to_central';

export interface FundTransfer {
  id: string;
  regionId: string;
  regionName: string;
  direction: TransferDirection;
  fromDistrict?: string;
  transferNo: string;
  amount: number;
  transferDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  note?: string;
  isReversed: boolean;
  reversalReason?: string;
  reversedByUid?: string;
  reversedByName?: string;
  reversedAt?: unknown;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
}

export type CentralEntryType = 'income' | 'expense';

export type CentralCategory =
  | 'direct_donation'
  | 'special_fund'
  | 'bank_interest'
  | 'lawyer_fee'
  | 'court_fee'
  | 'documentation'
  | 'travel'
  | 'office'
  | 'central_event'
  | 'district_support'
  | 'other';

export interface CentralEntry {
  id: string;
  entryType: CentralEntryType;
  category: CentralCategory;
  voucherNo: string;
  title: string;
  amount: number;
  entryDate: string; // YYYY-MM-DD
  targetArea?: string;
  partyName?: string;
  paymentMethod?: PaymentMethod;
  note?: string;
  isReversed: boolean;
  reversalReason?: string;
  reversedByUid?: string;
  reversedByName?: string;
  reversedAt?: unknown;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
}

export interface CentralSettings {
  id: 'central';
  allowNegativeBalance: boolean;
  enableMemberWhatsAppShare?: boolean;
  updatedByUid: string;
  updatedByName: string;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  regionId: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export type PersonalEntryType = 'expense' | 'income';

export type PersonalCategory =
  | 'travel'
  | 'food'
  | 'bills'
  | 'shopping'
  | 'health'
  | 'family'
  | 'other';

export interface PersonalLedgerEntry {
  id: string;
  uid: string;
  entryType: PersonalEntryType;
  category: PersonalCategory;
  title: string;
  amount: number;
  entryDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  note?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TokenInstallmentLine {
  title: string;
  dueDate: string;
  required: number;
  paid: number;
  status: 'paid' | 'partial' | 'due';
}

export interface ReportToken {
  tokenId: string;
  regionId: string;
  regionName: string;
  regionAddress?: string;
  memberId: string;
  memberName: string;
  maskedMobile: string;
  writNo?: string;
  serialNo?: string;
  district?: string;
  upazila?: string;
  openingBalance: number;
  totalRequired: number;
  totalPaid: number;
  balanceDue: number;
  installments: TokenInstallmentLine[];
  durationHours: number;
  expiresAt: unknown;
  revoked: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface CentralReportRegionRow {
  regionId: string;
  regionNameBn: string;
  code: string;
  memberCount: number;
  totalCollected: number;
  districtExpensesTotal: number;
  districtsCashTotal: number;
  regionExpensesTotal: number;
  regionCashBalance: number;
  transferredToCentral: number;
  totalDue: number;
}

export interface CentralReportTransferRow {
  id: string;
  regionId: string;
  regionName: string;
  transferNo: string;
  transferDate: string;
  paymentMethod: PaymentMethod;
  amount: number;
  note?: string;
}

export interface CentralReportEntryRow {
  id: string;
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
}

export interface CentralReportToken {
  tokenId: string;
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
  expiresAt: unknown;
  revoked: boolean;
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
}

export const SUPER_ADMIN_EMAIL = 'akmsrs4@gmail.com';
export const STAFF_AUTH_DOMAIN = 'sesip-welfare.app';

export const BLUEPRINT_LIMITS = {
  idRegex: /^[a-zA-Z0-9_\-]+$/,
  mobileRegex: /^01[3-9][0-9]{8}$/,
  dateRegex: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  nameMax: 160,
  shortTextMax: 120,
  addressMax: 300,
  noteMax: 500,
  workplaceMax: 240,
  districtMax: 80,
} as const;

export const INITIAL_REGIONS: Array<{
  id: string;
  nameBn: string;
  nameEn: string;
  code: string;
  address: string;
  sortOrder: number;
}> = [
  {
    id: 'dhaka',
    nameBn: 'ঢাকা অঞ্চল',
    nameEn: 'Dhaka Region',
    code: 'DHK-01',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, ঢাকা অঞ্চল, ঢাকা',
    sortOrder: 1,
  },
  {
    id: 'chattogram',
    nameBn: 'চট্টগ্রাম অঞ্চল',
    nameEn: 'Chattogram Region',
    code: 'CTG-02',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, চট্টগ্রাম অঞ্চল, চট্টগ্রাম',
    sortOrder: 2,
  },
  {
    id: 'rajshahi',
    nameBn: 'রাজশাহী অঞ্চল',
    nameEn: 'Rajshahi Region',
    code: 'RAJ-03',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, রাজশাহী অঞ্চল, রাজশাহী',
    sortOrder: 3,
  },
  {
    id: 'khulna',
    nameBn: 'খুলনা অঞ্চল',
    nameEn: 'Khulna Region',
    code: 'KHL-04',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, খুলনা অঞ্চল, খুলনা',
    sortOrder: 4,
  },
  {
    id: 'barishal',
    nameBn: 'বরিশাল অঞ্চল',
    nameEn: 'Barishal Region',
    code: 'BAR-05',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, বরিশাল অঞ্চল, বরিশাল',
    sortOrder: 5,
  },
  {
    id: 'sylhet',
    nameBn: 'সিলেট অঞ্চল',
    nameEn: 'Sylhet Region',
    code: 'SYL-06',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, সিলেট অঞ্চল, সিলেট',
    sortOrder: 6,
  },
  {
    id: 'rangpur',
    nameBn: 'রংপুর অঞ্চল',
    nameEn: 'Rangpur Region',
    code: 'RNG-07',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, রংপুর অঞ্চল, রংপুর',
    sortOrder: 7,
  },
  {
    id: 'mymensingh',
    nameBn: 'ময়মনসিংহ অঞ্চল',
    nameEn: 'Mymensingh Region',
    code: 'MYM-08',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, ময়মনসিংহ অঞ্চল, ময়মনসিংহ',
    sortOrder: 8,
  },
  {
    id: 'cumilla',
    nameBn: 'কুমিল্লা অঞ্চল',
    nameEn: 'Cumilla Region',
    code: 'CUM-09',
    address: 'মাধ্যমিক ও উচ্চ শিক্ষা, কুমিল্লা অঞ্চল, কুমিল্লা',
    sortOrder: 9,
  },
  {
    id: 'thana_education_office',
    nameBn: 'থানা মাধ্যমিক অফিস',
    nameEn: 'Thana Secondary Education Office',
    code: 'TSEO-10',
    address: 'থানা মাধ্যমিক শিক্ষা অফিস, সেসিপ ইউনিট',
    sortOrder: 10,
  },
];

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  central_staff: 'কেন্দ্রীয় কর্মকর্তা / প্যানেল',
  regional_admin: 'অঞ্চল/অফিস অ্যাডমিন',
  treasurer: 'কোষাধ্যক্ষ',
  district_rep: 'জেলা প্রতিনিধি',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bkash: 'বিকাশ',
  nagad: 'নগদ',
  rocket: 'রকেট',
  bank: 'ব্যাংক',
  cash: 'নগদ ক্যাশ',
  other: 'অন্যান্য',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  lawyer_fee: 'আইনজীবী ফি',
  court_fee: 'আদালত/স্ট্যাম্প ফি',
  documentation: 'কাগজপত্র ও ফটোকপি',
  travel: 'যাতায়াত ও ভ্রমণ',
  office: 'অফিস ও যোগাযোগ',
  other: 'অন্যান্য ব্যয়',
};

export const EXPENSE_SCOPE_LABELS: Record<ExpenseScope, string> = {
  region: 'অঞ্চল পর্যায়ের ব্যয়',
  district: 'জেলা পর্যায়ের ব্যয়',
};

export const TRANSFER_DIRECTION_LABELS: Record<TransferDirection, string> = {
  district_to_region: 'জেলা → অঞ্চল স্থানান্তর',
  region_to_central: 'অঞ্চল → কেন্দ্র স্থানান্তর',
};

export const CENTRAL_CATEGORY_LABELS: Record<CentralCategory, string> = {
  direct_donation: 'সরাসরি কেন্দ্রীয় অনুদান/জমা',
  special_fund: 'বিশেষ কল্যাণ তহবিল জমা',
  bank_interest: 'ব্যাংক মুনাফা / অন্যান্য জমা',
  lawyer_fee: 'কেন্দ্রীয় আইনজীবী ফি',
  court_fee: 'হাইকোর্ট / আপিল / স্ট্যাম্প ফি',
  documentation: 'কেন্দ্রীয় নথিপত্র ও প্রিন্টিং',
  travel: 'কেন্দ্রীয় ভ্রমণ ও সমন্বয়',
  office: 'কেন্দ্রীয় অফিস পরিচালনা ব্যয়',
  central_event: 'কেন্দ্রীয় সভা ও কর্মসূচি',
  district_support: 'জেলা/অঞ্চল পর্যায়ে সহায়তা',
  other: 'অন্যান্য কেন্দ্রীয় লেনদেন',
};

export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  active: 'সক্রিয়',
  transferred: 'বদলি',
  inactive: 'স্থগিত',
};

export const PERSONAL_CATEGORY_LABELS: Record<PersonalCategory, string> = {
  travel: 'যাতায়াত ও গাড়ি ভাড়া',
  food: 'খাবার ও আপ্যায়ন',
  bills: 'মোবাইল, ইন্টারনেট ও বিল',
  shopping: 'কেনাকাটা ও সামগ্রী',
  health: 'চিকিৎসা ও স্বাস্থ্য',
  family: 'পারিবারিক খরচ',
  other: 'অন্যান্য ব্যক্তিগত হিসাব',
};
