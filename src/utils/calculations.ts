import {
  CentralEntry,
  ExpenseEntry,
  FundTransfer,
  InstallmentCycle,
  Member,
  PaymentEntry,
  Region,
  TokenInstallmentLine,
} from '../types';

export interface DateRangeFilter {
  start?: string; // YYYY-MM-DD
  end?: string; // YYYY-MM-DD
}

export function isWithinDateRange(dateStr: string | undefined, range?: DateRangeFilter): boolean {
  if (!range || (!range.start && !range.end)) return true;
  if (!dateStr) return false;
  if (range.start && dateStr < range.start) return false;
  if (range.end && dateStr > range.end) return false;
  return true;
}

export interface MemberFinancialSummary {
  member: Member;
  openingBalance: number;
  ledgerPaymentsNet: number;
  totalPaid: number;
  totalRequired: number;
  balanceDue: number;
  overpaid: number;
  status: 'paid' | 'partial' | 'due';
  installments: TokenInstallmentLine[];
}

export interface DistrictSummary {
  district: string;
  memberCount: number;
  activeCount: number;
  totalRequired: number;
  totalPaid: number;
  totalDue: number;
  districtExpenses: number;
  transferredToRegion: number;
  districtCashBalance: number;
  collectionRate: number;
}

export interface RegionFinancialTotals {
  memberCount: number;
  activeMemberCount: number;
  totalRequired: number;
  totalCollected: number;
  totalDue: number;
  districtExpensesTotal: number;
  regionExpensesTotal: number;
  totalExpenses: number;
  transferredDistrictToRegionTotal: number;
  transferredRegionToCentralTotal: number;
  districtsCashTotal: number;
  regionCashBalance: number;
  netCashBalance: number;
  collectionRate: number;
}

export interface CentralRegionBreakdownRow {
  regionId: string;
  regionNameBn: string;
  code: string;
  memberCount: number;
  activeMemberCount: number;
  totalRequired: number;
  totalCollected: number;
  totalDue: number;
  districtExpensesTotal: number;
  regionExpensesTotal: number;
  totalExpenses: number;
  transferredDistrictToRegionTotal: number;
  transferredRegionToCentralTotal: number;
  districtsCashTotal: number;
  regionCashBalance: number;
  netCashBalance: number;
}

export interface CentralSummary {
  receivedFromRegions: number;
  centralDirectIncome: number;
  totalCentralInflow: number;
  centralExpenses: number;
  centralNetBalance: number;
  totalCountryCollected: number;
  totalCountryDue: number;
  totalCountryExpenses: number;
  totalDistrictsCashHeld: number;
  totalRegionsCashHeld: number;
  regionBreakdown: CentralRegionBreakdownRow[];
}

export function computeMemberFinancialSummary(
  member: Member,
  cycles: InstallmentCycle[],
  payments: PaymentEntry[],
  dateRange?: DateRangeFilter
): MemberFinancialSummary {
  const hasStart = Boolean(dateRange?.start);
  const hasEnd = Boolean(dateRange?.end);
  const hasDateRange = hasStart || hasEnd;
  const activeCycles = [...cycles]
    .filter((c) => {
      if (!c.isActive) return false;
      if (!hasStart && !hasEnd) return true;
      if (!hasStart && hasEnd) return c.dueDate <= dateRange!.end!;
      return isWithinDateRange(c.dueDate, dateRange);
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const memberPayments = payments.filter(
    (p) => p.memberId === member.id && (!hasDateRange || isWithinDateRange(p.paymentDate, dateRange))
  );

  // Integer BDT sum of all non-reversed payments minus reversals
  const ledgerPaymentsNet = memberPayments.reduce((sum, p) => sum + Math.round(p.amount), 0);
  const openingBalance = hasStart ? 0 : Math.max(0, Math.round(member.openingBalance || 0));
  const totalPaid = Math.max(0, openingBalance + ledgerPaymentsNet);

  const isObligated = member.status === 'active';
  const totalRequired = isObligated
    ? activeCycles.reduce((sum, c) => sum + Math.round(c.amountPerMember), 0)
    : 0;

  // Allocate totalPaid sequentially across active installment cycles (FIFO) + direct cycle matching
  const directByCycle = new Map<string, number>();
  let poolRemaining = openingBalance;

  for (const p of memberPayments) {
    if (p.cycleId && activeCycles.some((c) => c.id === p.cycleId)) {
      directByCycle.set(p.cycleId, (directByCycle.get(p.cycleId) || 0) + Math.round(p.amount));
    } else {
      poolRemaining += Math.round(p.amount);
    }
  }

  // First pass: direct cycle allocations (clamp non-negative)
  const allocated = new Map<string, number>();
  for (const c of activeCycles) {
    const direct = directByCycle.get(c.id) || 0;
    if (direct < 0) {
      poolRemaining += direct;
      allocated.set(c.id, 0);
    } else if (direct > c.amountPerMember) {
      poolRemaining += direct - c.amountPerMember;
      allocated.set(c.id, c.amountPerMember);
    } else {
      allocated.set(c.id, direct);
    }
  }

  // Second pass: distribute unallocated pool & openingBalance to unpaid installments
  if (poolRemaining < 0) poolRemaining = 0;
  const installments: TokenInstallmentLine[] = activeCycles.map((c) => {
    const req = isObligated ? Math.round(c.amountPerMember) : 0;
    let paidForCycle = allocated.get(c.id) || 0;
    if (isObligated && poolRemaining > 0 && paidForCycle < req) {
      const add = Math.min(req - paidForCycle, poolRemaining);
      paidForCycle += add;
      poolRemaining -= add;
    }
    const status: 'paid' | 'partial' | 'due' =
      req === 0 || paidForCycle >= req ? 'paid' : paidForCycle > 0 ? 'partial' : 'due';
    return {
      title: c.title,
      dueDate: c.dueDate,
      required: req,
      paid: paidForCycle,
      status,
    };
  });

  const balanceDue = Math.max(0, totalRequired - totalPaid);
  const overpaid = Math.max(0, totalPaid - totalRequired);
  const status: 'paid' | 'partial' | 'due' =
    totalRequired === 0 || balanceDue === 0 ? 'paid' : totalPaid > 0 ? 'partial' : 'due';

  return {
    member,
    openingBalance,
    ledgerPaymentsNet,
    totalPaid,
    totalRequired,
    balanceDue,
    overpaid,
    status,
    installments,
  };
}

export function computeRegionFinancials(
  members: Member[],
  cycles: InstallmentCycle[],
  payments: PaymentEntry[],
  expenses: ExpenseEntry[],
  fundTransfers: FundTransfer[] = [],
  dateRange?: DateRangeFilter
): {
  totals: RegionFinancialTotals;
  memberSummaries: MemberFinancialSummary[];
  districtSummaries: DistrictSummary[];
} {
  const hasDateRange = Boolean(dateRange && (dateRange.start || dateRange.end));
  const memberSummaries = members.map((m) =>
    computeMemberFinancialSummary(m, cycles, payments, dateRange)
  );

  const totalRequired = memberSummaries.reduce((s, m) => s + m.totalRequired, 0);
  const totalCollected = memberSummaries.reduce((s, m) => s + m.totalPaid, 0);
  const totalDue = memberSummaries.reduce((s, m) => s + m.balanceDue, 0);

  const activeExpenses = expenses.filter(
    (e) => !e.isReversed && (!hasDateRange || isWithinDateRange(e.expenseDate, dateRange))
  );

  let districtExpensesTotal = 0;
  let regionExpensesTotal = 0;
  const districtExpenseMap = new Map<string, number>();

  for (const e of activeExpenses) {
    const amt = Math.round(e.amount);
    if (e.scope === 'district' && e.district?.trim()) {
      const dist = e.district.trim();
      districtExpensesTotal += amt;
      districtExpenseMap.set(dist, (districtExpenseMap.get(dist) || 0) + amt);
    } else {
      regionExpensesTotal += amt;
    }
  }
  const totalExpenses = districtExpensesTotal + regionExpensesTotal;

  const activeTransfers = fundTransfers.filter(
    (t) => !t.isReversed && (!hasDateRange || isWithinDateRange(t.transferDate, dateRange))
  );

  let transferredDistrictToRegionTotal = 0;
  let transferredRegionToCentralTotal = 0;
  const districtTransferMap = new Map<string, number>();

  for (const t of activeTransfers) {
    const amt = Math.round(t.amount);
    if (t.direction === 'district_to_region' && t.fromDistrict?.trim()) {
      const dist = t.fromDistrict.trim();
      transferredDistrictToRegionTotal += amt;
      districtTransferMap.set(dist, (districtTransferMap.get(dist) || 0) + amt);
    } else if (t.direction === 'region_to_central') {
      transferredRegionToCentralTotal += amt;
    }
  }

  // District grouping (also include any district that has district-level expenses or transfers)
  const districtMap = new Map<
    string,
    {
      district: string;
      memberCount: number;
      activeCount: number;
      totalRequired: number;
      totalPaid: number;
      totalDue: number;
    }
  >();

  for (const ms of memberSummaries) {
    const key = ms.member.district.trim() || 'অনির্ধারিত';
    const existing = districtMap.get(key) || {
      district: key,
      memberCount: 0,
      activeCount: 0,
      totalRequired: 0,
      totalPaid: 0,
      totalDue: 0,
    };
    existing.memberCount += 1;
    if (ms.member.status === 'active') existing.activeCount += 1;
    existing.totalRequired += ms.totalRequired;
    existing.totalPaid += ms.totalPaid;
    existing.totalDue += ms.balanceDue;
    districtMap.set(key, existing);
  }

  for (const dist of new Set([...districtExpenseMap.keys(), ...districtTransferMap.keys()])) {
    if (!districtMap.has(dist)) {
      districtMap.set(dist, {
        district: dist,
        memberCount: 0,
        activeCount: 0,
        totalRequired: 0,
        totalPaid: 0,
        totalDue: 0,
      });
    }
  }

  const districtSummaries: DistrictSummary[] = Array.from(districtMap.values())
    .map((d) => {
      const districtExpenses = districtExpenseMap.get(d.district) || 0;
      const transferredToRegion = districtTransferMap.get(d.district) || 0;
      const districtCashBalance = d.totalPaid - districtExpenses - transferredToRegion;
      return {
        ...d,
        districtExpenses,
        transferredToRegion,
        districtCashBalance,
        collectionRate:
          d.totalRequired > 0
            ? Math.min(100, Math.round((d.totalPaid / d.totalRequired) * 100))
            : 100,
      };
    })
    .sort((a, b) => b.memberCount - a.memberCount || b.totalPaid - a.totalPaid);

  const districtsCashTotal = totalCollected - districtExpensesTotal - transferredDistrictToRegionTotal;
  const regionCashBalance =
    transferredDistrictToRegionTotal - regionExpensesTotal - transferredRegionToCentralTotal;
  const netCashBalance = totalCollected - totalExpenses - transferredRegionToCentralTotal;

  const collectionRate =
    totalRequired > 0 ? Math.min(100, Math.round((totalCollected / totalRequired) * 100)) : 100;

  return {
    totals: {
      memberCount: members.length,
      activeMemberCount: members.filter((m) => m.status === 'active').length,
      totalRequired,
      totalCollected,
      totalDue,
      districtExpensesTotal,
      regionExpensesTotal,
      totalExpenses,
      transferredDistrictToRegionTotal,
      transferredRegionToCentralTotal,
      districtsCashTotal,
      regionCashBalance,
      netCashBalance,
      collectionRate,
    },
    memberSummaries,
    districtSummaries,
  };
}

export function computeCentralSummary(
  regions: Region[],
  dataByRegion: Record<
    string,
    {
      members: Member[];
      cycles: InstallmentCycle[];
      payments: PaymentEntry[];
      expenses: ExpenseEntry[];
      fundTransfers: FundTransfer[];
    }
  >,
  centralEntries: CentralEntry[],
  dateRange?: DateRangeFilter
): CentralSummary {
  const hasDateRange = Boolean(dateRange && (dateRange.start || dateRange.end));

  const regionBreakdown: CentralRegionBreakdownRow[] = regions.map((r) => {
    const bundle = dataByRegion[r.id] || {
      members: [],
      cycles: [],
      payments: [],
      expenses: [],
      fundTransfers: [],
    };
    const { totals } = computeRegionFinancials(
      bundle.members,
      bundle.cycles,
      bundle.payments,
      bundle.expenses,
      bundle.fundTransfers,
      dateRange
    );
    return {
      regionId: r.id,
      regionNameBn: r.nameBn,
      code: r.code,
      memberCount: totals.memberCount,
      activeMemberCount: totals.activeMemberCount,
      totalRequired: totals.totalRequired,
      totalCollected: totals.totalCollected,
      totalDue: totals.totalDue,
      districtExpensesTotal: totals.districtExpensesTotal,
      regionExpensesTotal: totals.regionExpensesTotal,
      totalExpenses: totals.totalExpenses,
      transferredDistrictToRegionTotal: totals.transferredDistrictToRegionTotal,
      transferredRegionToCentralTotal: totals.transferredRegionToCentralTotal,
      districtsCashTotal: totals.districtsCashTotal,
      regionCashBalance: totals.regionCashBalance,
      netCashBalance: totals.netCashBalance,
    };
  });

  const receivedFromRegions = regionBreakdown.reduce(
    (s, r) => s + r.transferredRegionToCentralTotal,
    0
  );

  const activeCentral = centralEntries.filter(
    (c) => !c.isReversed && (!hasDateRange || isWithinDateRange(c.entryDate, dateRange))
  );

  const centralDirectIncome = activeCentral
    .filter((c) => c.entryType === 'income')
    .reduce((s, c) => s + Math.round(c.amount), 0);

  const centralExpenses = activeCentral
    .filter((c) => c.entryType === 'expense')
    .reduce((s, c) => s + Math.round(c.amount), 0);

  const totalCentralInflow = receivedFromRegions + centralDirectIncome;
  const centralNetBalance = totalCentralInflow - centralExpenses;

  const totalCountryCollected =
    regionBreakdown.reduce((s, r) => s + r.totalCollected, 0) + centralDirectIncome;
  const totalCountryDue = regionBreakdown.reduce((s, r) => s + r.totalDue, 0);
  const totalCountryExpenses =
    regionBreakdown.reduce((s, r) => s + r.totalExpenses, 0) + centralExpenses;
  const totalDistrictsCashHeld = regionBreakdown.reduce((s, r) => s + r.districtsCashTotal, 0);
  const totalRegionsCashHeld = regionBreakdown.reduce((s, r) => s + r.regionCashBalance, 0);

  return {
    receivedFromRegions,
    centralDirectIncome,
    totalCentralInflow,
    centralExpenses,
    centralNetBalance,
    totalCountryCollected,
    totalCountryDue,
    totalCountryExpenses,
    totalDistrictsCashHeld,
    totalRegionsCashHeld,
    regionBreakdown,
  };
}
