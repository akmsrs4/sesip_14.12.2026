import {
  AuditLog,
  CentralEntry,
  CentralSettings,
  ExpenseEntry,
  FundTransfer,
  INITIAL_REGIONS,
  InstallmentCycle,
  Member,
  PaymentEntry,
  Region,
  StaffUser,
} from '../types';

export function buildSandboxState(): {
  regions: Region[];
  membersByRegion: Record<string, Member[]>;
  cyclesByRegion: Record<string, InstallmentCycle[]>;
  paymentsByRegion: Record<string, PaymentEntry[]>;
  expensesByRegion: Record<string, ExpenseEntry[]>;
  fundTransfersByRegion: Record<string, FundTransfer[]>;
  auditLogsByRegion: Record<string, AuditLog[]>;
  centralEntries: CentralEntry[];
  centralSettings: CentralSettings;
  staffList: StaffUser[];
} {
  const regions: Region[] = INITIAL_REGIONS.map((r) => ({
    ...r,
    officePhone: '01700000000',
    adminName: 'নমুনা আঞ্চলিক অ্যাডমিন',
    adminMobile: '01711000000',
    defaultTokenHours: 24,
    allowNegativeBalance: false,
    isActive: true,
    createdByUid: 'sandbox_super',
  }));

  const membersByRegion: Record<string, Member[]> = {};
  const cyclesByRegion: Record<string, InstallmentCycle[]> = {};
  const paymentsByRegion: Record<string, PaymentEntry[]> = {};
  const expensesByRegion: Record<string, ExpenseEntry[]> = {};
  const fundTransfersByRegion: Record<string, FundTransfer[]> = {};
  const auditLogsByRegion: Record<string, AuditLog[]> = {};

  for (const r of regions) {
    membersByRegion[r.id] = [];
    cyclesByRegion[r.id] = [
      {
        id: `cyc_${r.id}_1`,
        regionId: r.id,
        title: '১ম কিস্তি — মামলা ফাইলিং ও রিটেইনার',
        amountPerMember: 2000,
        dueDate: '2026-01-15',
        description: 'সকল সদস্যের জন্য সমহারে নির্ধারিত ১ম কিস্তি',
        isActive: true,
        createdByUid: 'sandbox_super',
      },
      {
        id: `cyc_${r.id}_2`,
        regionId: r.id,
        title: '২য় কিস্তি — শুনানি ও কাগজপত্র ব্যয়',
        amountPerMember: 3000,
        dueDate: '2026-03-01',
        description: 'সকল সদস্যের জন্য সমহারে নির্ধারিত ২য় কিস্তি',
        isActive: true,
        createdByUid: 'sandbox_super',
      },
    ];
    paymentsByRegion[r.id] = [];
    expensesByRegion[r.id] = [];
    fundTransfersByRegion[r.id] = [];
    auditLogsByRegion[r.id] = [];
  }

  // Sandbox sample data for Rangpur and Thana Secondary Education Office
  membersByRegion['rangpur'] = [
    {
      id: 'mem_01717850780',
      regionId: 'rangpur',
      serialNo: '387',
      writNo: 'Writ Petition No 10621 of 2024',
      name: 'মো: সাইদুর রহমান',
      designation: 'উপজেলা একাডেমিক সুপারভাইজার',
      workplace: 'উপজেলা মাধ্যমিক শিক্ষা অফিস, রংপুর',
      mobile: '01717850780',
      whatsappMobile: '01717850780',
      email: 'apsaidur@gmail.com',
      district: 'রংপুর',
      upazila: 'মিঠাপুকুর',
      homeDistrict: 'রংপুর',
      openingBalance: 2000,
      status: 'active',
      updatedByUid: 'sandbox_super',
    },
    {
      id: 'mem_01722054825',
      regionId: 'rangpur',
      serialNo: '103',
      writNo: 'Writ Petition No 10621 of 2024',
      name: 'মো: নজরুল ইসলাম',
      designation: 'সহকারী পরিদর্শক',
      workplace: 'জেলা শিক্ষা অফিস, দিনাজপুর',
      mobile: '01722054825',
      whatsappMobile: '01722054825',
      email: '',
      district: 'দিনাজপুর',
      upazila: 'সদর',
      homeDistrict: 'দিনাজপুর',
      openingBalance: 0,
      status: 'active',
      updatedByUid: 'sandbox_super',
    },
    {
      id: 'mem_01787708012',
      regionId: 'rangpur',
      serialNo: '80',
      writNo: 'Writ Petition No 10621 of 2024',
      name: 'শামসুন্নাহার বেগম',
      designation: 'সহকারী',
      workplace: 'আঞ্চলিক কার্যালয়, রংপুর',
      mobile: '01787708012',
      whatsappMobile: '01787708012',
      email: '',
      district: 'গাইবান্ধা',
      upazila: 'পলাশবাড়ী',
      homeDistrict: 'গাইবান্ধা',
      openingBalance: 0,
      status: 'active',
      updatedByUid: 'sandbox_super',
    },
  ];

  paymentsByRegion['rangpur'] = [
    {
      id: 'pay_sb_1',
      regionId: 'rangpur',
      memberId: 'mem_01717850780',
      memberName: 'মো: সাইদুর রহমান',
      memberMobile: '01717850780',
      memberDistrict: 'রংপুর',
      cycleId: 'cyc_rangpur_2',
      cycleTitle: '২য় কিস্তি — শুনানি ও কাগজপত্র ব্যয়',
      amount: 3000,
      entryType: 'payment',
      receiptNo: 'MR-RNG-101',
      paymentMethod: 'bkash',
      paymentDate: '2026-03-05',
      note: 'নমুনা জমা',
      recordedByUid: 'sandbox_super',
      recordedByName: 'ডেমো অ্যাডমিন',
    },
    {
      id: 'pay_sb_2',
      regionId: 'rangpur',
      memberId: 'mem_01722054825',
      memberName: 'মো: নজরুল ইসলাম',
      memberMobile: '01722054825',
      memberDistrict: 'দিনাজপুর',
      cycleId: 'cyc_rangpur_1',
      cycleTitle: '১ম কিস্তি — মামলা ফাইলিং ও রিটেইনার',
      amount: 2000,
      entryType: 'payment',
      receiptNo: 'MR-RNG-102',
      paymentMethod: 'bank',
      paymentDate: '2026-02-18',
      note: 'নমুনা জমা',
      recordedByUid: 'sandbox_super',
      recordedByName: 'ডেমো অ্যাডমিন',
    },
  ];

  expensesByRegion['rangpur'] = [
    {
      id: 'exp_sb_1',
      regionId: 'rangpur',
      scope: 'region',
      voucherNo: 'VCH-RNG-01',
      category: 'lawyer_fee',
      title: 'সিনিয়র আইনজীবী শুনানি ফি (নমুনা)',
      amount: 1500,
      expenseDate: '2026-03-08',
      paidTo: 'অ্যাডভোকেট চেম্বার',
      isReversed: false,
      recordedByUid: 'sandbox_super',
      recordedByName: 'ডেমো অ্যাডমিন',
    },
    {
      id: 'exp_sb_2',
      regionId: 'rangpur',
      scope: 'district',
      district: 'রংপুর',
      voucherNo: 'VCH-RNG-02',
      category: 'documentation',
      title: 'জেলা পর্যায়ের কাগজপত্র ও ফটোকপি (নমুনা)',
      amount: 500,
      expenseDate: '2026-03-06',
      paidTo: 'স্থানীয় প্রিন্টিং',
      isReversed: false,
      recordedByUid: 'sandbox_super',
      recordedByName: 'ডেমো অ্যাডমিন',
    },
  ];

  fundTransfersByRegion['rangpur'] = [
    {
      id: 'trf_sb_1',
      regionId: 'rangpur',
      regionName: 'রংপুর অঞ্চল',
      direction: 'district_to_region',
      fromDistrict: 'রংপুর',
      transferNo: 'TRF-RNG-01',
      amount: 4500,
      transferDate: '2026-03-07',
      paymentMethod: 'bank',
      note: 'রংপুর জেলা হতে সকল ব্যয় বাদে অবশিষ্ট অর্থ অঞ্চলে স্থানান্তর (নমুনা)',
      isReversed: false,
      recordedByUid: 'sandbox_super',
      recordedByName: 'ডেমো অ্যাডমিন',
    },
    {
      id: 'trf_sb_2',
      regionId: 'rangpur',
      regionName: 'রংপুর অঞ্চল',
      direction: 'region_to_central',
      transferNo: 'TRF-RNG-02',
      amount: 3000,
      transferDate: '2026-03-09',
      paymentMethod: 'bank',
      note: 'রংপুর অঞ্চল হতে কেন্দ্রীয় তহবিলে প্রেরণ (নমুনা)',
      isReversed: false,
      recordedByUid: 'sandbox_super',
      recordedByName: 'ডেমো অ্যাডমিন',
    },
  ];

  membersByRegion['thana_education_office'] = [
    {
      id: 'mem_01711223344',
      regionId: 'thana_education_office',
      serialNo: '15',
      writNo: 'Writ Petition No 10621 of 2024',
      name: 'মো: কামরুল হাসান',
      designation: 'কম্পিউটার অপারেটর',
      workplace: 'থানা মাধ্যমিক শিক্ষা অফিস, মিরপুর, ঢাকা',
      mobile: '01711223344',
      whatsappMobile: '01711223344',
      email: 'kamrul.tseo@example.com',
      district: 'ঢাকা',
      upazila: 'মিরপুর',
      homeDistrict: 'টাঙ্গাইল',
      openingBalance: 2000,
      status: 'active',
      updatedByUid: 'sandbox_super',
    },
  ];

  const centralEntries: CentralEntry[] = [
    {
      id: 'cnt_sb_1',
      entryType: 'expense',
      category: 'lawyer_fee',
      voucherNo: 'CNT-001',
      title: 'সুপ্রিম কোর্ট শুনানি ও আইনজীবী রিটেইনার (নমুনা)',
      amount: 2000,
      entryDate: '2026-03-10',
      targetArea: 'কেন্দ্রীয় / হাইকোর্ট ইউনিট',
      partyName: 'সিনিয়র অ্যাডভোকেট চেম্বার',
      paymentMethod: 'bank',
      note: 'নমুনা কেন্দ্রীয় ব্যয়',
      isReversed: false,
      recordedByUid: 'sandbox_super',
      recordedByName: 'ডেমো সুপার অ্যাডমিন',
    },
  ];

  const centralSettings: CentralSettings = {
    id: 'central',
    allowNegativeBalance: false,
    updatedByUid: 'sandbox_super',
    updatedByName: 'ডেমো সুপার অ্যাডমিন',
  };

  const staffList: StaffUser[] = [
    {
      uid: 'sb_staff_1',
      mobile: '01711000111',
      email: '01711000111@sesip-welfare.app',
      name: 'মো: রাশেদুল ইসলাম',
      designation: 'জেলা প্রতিনিধি (দিনাজপুর)',
      role: 'district_rep',
      assignedRegionId: 'rangpur',
      assignedDistrict: 'দিনাজপুর',
      canViewAllRegions: false,
      canViewAllDistricts: false,
      permissions: {
        canEditMembers: false,
        canCollectPayments: false,
        canRecordExpenses: false,
        canImportExport: false,
        canManageRoles: false,
        canExportReports: true,
      },
      isActive: true,
      createdByUid: 'sandbox_super',
    },
  ];

  return {
    regions,
    membersByRegion,
    cyclesByRegion,
    paymentsByRegion,
    expensesByRegion,
    fundTransfersByRegion,
    auditLogsByRegion,
    centralEntries,
    centralSettings,
    staffList,
  };
}
