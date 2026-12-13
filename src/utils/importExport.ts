import { INITIAL_REGIONS, Member, MEMBER_STATUS_LABELS, PaymentEntry } from '../types';
import {
  BD_DISTRICTS,
  METRO_THANAS_BY_DISTRICT,
  REGION_DISTRICTS,
  UPAZILAS_BY_DISTRICT,
} from './bdDistricts';
import type { MemberFinancialSummary } from './calculations';
import { clampString, formatDateDMY, isValidBDMobile, normalizeMobile, toSafeInt } from './format';

export interface ParsedSpreadsheet {
  headers: string[];
  rows: string[][];
  hasCorruptedQuestionMarks: boolean;
  detectedHeaderRowIndex: number;
}

export interface ColumnMapping {
  serialNo: number;
  writNo: number;
  name: number;
  designation: number;
  workplace: number;
  mobile: number;
  whatsappMobile: number;
  email: number;
  region: number;
  district: number;
  upazila: number;
  homeDistrict: number;
  openingBalance: number;
}

export interface ImportPreviewRow {
  rowIndex: number;
  serialNo: string;
  writNo: string;
  name: string;
  designation: string;
  workplace: string;
  mobile: string;
  whatsappMobile: string;
  email: string;
  region: string;
  district: string;
  upazila: string;
  homeDistrict: string;
  openingBalance: number;
  valid: boolean;
  error?: string;
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

function normalizeBnDigitsToAscii(raw: string): string {
  return raw.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

function normalizeBnLocationKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[ঁং]/g, 'ং')
    .replace(/ঙ/g, 'ং')
    .replace(/ী/g, 'ি')
    .replace(/ূ/g, 'ু')
    .replace(/ণ/g, 'ন')
    .replace(/ড়/g, 'র')
    .replace(/ঢ়/g, 'র')
    .replace(/য/g, 'জ')
    .replace(/য়/g, 'ই')
    .replace(/[-–—,.:;()]/g, '');
}

const DISTRICT_BY_KEY = new Map<string, string>();
for (const d of BD_DISTRICTS) {
  DISTRICT_BY_KEY.set(normalizeBnLocationKey(d), d);
}
// Common spelling aliases in Bengali spreadsheets
DISTRICT_BY_KEY.set(normalizeBnLocationKey('চট্রগ্রাম'), 'চট্টগ্রাম');
DISTRICT_BY_KEY.set(normalizeBnLocationKey('কোমিল্লা'), 'কুমিল্লা');
DISTRICT_BY_KEY.set(normalizeBnLocationKey('রাঙামাটি'), 'রাঙ্গামাটি');
DISTRICT_BY_KEY.set(normalizeBnLocationKey('ময়মনসিং'), 'ময়মনসিংহ');
DISTRICT_BY_KEY.set(normalizeBnLocationKey('বগুরা'), 'বগুড়া');

function canonicalizeDistrictName(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '';
  const exact = BD_DISTRICTS.find((d) => d === clean);
  if (exact) return exact;
  return DISTRICT_BY_KEY.get(normalizeBnLocationKey(clean)) || clean;
}

function findMatchingDistrictInText(text: string): string | undefined {
  const clean = text.trim();
  if (!clean) return undefined;
  for (const d of BD_DISTRICTS) {
    if (clean.includes(d)) return d;
  }
  const tokens = clean
    .split(/[\s,/\-–—()]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  for (let i = tokens.length - 1; i >= 0; i--) {
    const matched = DISTRICT_BY_KEY.get(normalizeBnLocationKey(tokens[i]));
    if (matched) return matched;
  }
  return undefined;
}

function findMatchingUpazilaInText(district: string, text: string): string {
  const clean = text.trim();
  if (!district || !clean) return '';
  const candidates = [
    ...(UPAZILAS_BY_DISTRICT[district] || []),
    ...(METRO_THANAS_BY_DISTRICT[district] || []),
  ];
  for (const item of candidates) {
    const baseName = item
      .replace(/\s*\([^)]*\)\s*/g, '')
      .replace(/\s*থানা$/i, '')
      .trim();
    if (item && clean.includes(item)) return item;
    if (baseName.length >= 3 && clean.includes(baseName)) return item;
  }
  const cleanKey = normalizeBnLocationKey(clean);
  for (const item of candidates) {
    const baseName = item
      .replace(/\s*\([^)]*\)\s*/g, '')
      .replace(/\s*থানা$/i, '')
      .trim();
    const key = normalizeBnLocationKey(baseName);
    if (key.length >= 3 && cleanKey.includes(key)) return item;
  }
  return '';
}

function resolveRegionIdFromLabel(regionLabel: string, fallbackRegionId?: string): string | undefined {
  const clean = regionLabel.replace(/\s*অঞ্চল\s*/g, '').trim().toLowerCase();
  if (clean) {
    const matched = INITIAL_REGIONS.find((r) => {
      const shortBn = r.nameBn.replace(/\s*অঞ্চল\s*/g, '').trim().toLowerCase();
      return (
        clean === shortBn ||
        clean.includes(shortBn) ||
        shortBn.includes(clean) ||
        clean.includes(r.nameEn.toLowerCase()) ||
        clean.includes(r.id.toLowerCase())
      );
    });
    if (matched) return matched.id;
  }
  return fallbackRegionId;
}

function extractAllBdMobiles(raw: string): string[] {
  const ascii = normalizeBnDigitsToAscii(raw);
  const matches = ascii.match(/(?:\+?88)?0?1[3-9]\d{8}/g) || [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    const norm = normalizeMobile(m);
    if (isValidBDMobile(norm) && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
  }
  return out;
}

function isJoiningDateLine(line: string): boolean {
  const clean = line.trim();
  if (!clean) return false;
  if (/^(?:যোগদান(?:ের\s*তারিখ)?|joining\s*date|তারিখ|তাং)\s*[:\-–ঃ]/i.test(clean)) {
    return true;
  }
  const ascii = normalizeBnDigitsToAscii(clean);
  return /^\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}$/.test(ascii);
}

function joinOfficeLines(lines: string[]): string {
  let acc = '';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (!acc) {
      acc = line;
    } else if (/^সংযুক্ত/i.test(line) || /[,;]$/.test(acc)) {
      acc = `${acc} ${line}`;
    } else if (/^(?:অফিস|কার্যালয়|বিদ্যালয়|মাদ্রাসা|কলেজ|স্কুল)/i.test(line)) {
      acc = `${acc} ${line}`;
    } else {
      acc = `${acc}, ${line}`;
    }
  }
  return acc;
}

export async function parseExcelOrCsvFile(file: File): Promise<ParsedSpreadsheet> {
  const XLSX = await import('xlsx');
  const isCsv = file.name.toLowerCase().endsWith('.csv');
  let matrix: string[][] = [];

  if (isCsv) {
    const text = await file.text();
    const workbook = XLSX.read(text, { type: 'string', raw: false });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    matrix = XLSX.utils.sheet_to_json<string[]>(firstSheet, { header: 1, defval: '' }) as string[][];
  } else {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    matrix = XLSX.utils.sheet_to_json<string[]>(firstSheet, { header: 1, defval: '' }) as string[][];
  }

  const normalizedMatrix = matrix.map((row) =>
    (Array.isArray(row) ? row : []).map((cell) => String(cell ?? '').trim())
  );

  // Detect actual header row (skipping banner title rows like "Writ Petition No ...")
  let headerIdx = 0;
  for (let i = 0; i < Math.min(10, normalizedMatrix.length); i++) {
    const nonEmptyCount = normalizedMatrix[i].filter((c) => c.length > 0).length;
    const joined = normalizedMatrix[i].join(' ').toLowerCase();
    if (
      nonEmptyCount >= 4 &&
      (joined.includes('email') ||
        joined.includes('mobile') ||
        joined.includes('নাম') ||
        joined.includes('মোবাইল') ||
        joined.includes('জেলা') ||
        joined.includes('রীট') ||
        joined.includes('রিট') ||
        joined.includes('পদবী') ||
        joined.includes('পদবি') ||
        joined.includes('অঞ্চল') ||
        joined.includes('হোয়াটস') ||
        joined.includes('???'))
    ) {
      headerIdx = i;
      break;
    }
    if (nonEmptyCount >= 5 && headerIdx === 0 && i > 0) {
      headerIdx = i;
    }
  }

  const rawTopHeaders = normalizedMatrix[headerIdx] || [];
  const nextRow = normalizedMatrix[headerIdx + 1] || [];

  // Detect 2-row merged Excel headers (e.g., Rangpur sheet has columns 1-7 merged vertically
  // while columns 8-10 "কর্মস্থল জেলা | উপজেলা | নিজ জেলা" sit on the second header row).
  const nextJoined = nextRow.join(' ').toLowerCase();
  const nextHasMobile = extractAllBdMobiles(nextJoined).length > 0;
  const nextHasNameLabel = /^(?:নাম|name)\s*[:\-–ঃ]/im.test(nextJoined);
  const nextNonEmpty = nextRow.filter((c) => c.length > 0).length;
  const nextHasSubHeaderKeywords =
    /কর্মস্থল\s*জেলা|নিজ\s*জেলা|উপজেলা|থানা|district|upazila|home\s*district/.test(nextJoined);
  const nextFillsEmptyTopCols =
    nextNonEmpty >= 2 &&
    nextRow.some((cell, idx) => cell.length > 0 && !(rawTopHeaders[idx] || '').trim());

  const hasSubHeader =
    nextRow.length > 0 &&
    !nextHasMobile &&
    !nextHasNameLabel &&
    (nextHasSubHeaderKeywords || nextFillsEmptyTopCols);

  const colCount = Math.max(rawTopHeaders.length, hasSubHeader ? nextRow.length : 0);
  const headers: string[] = [];
  for (let idx = 0; idx < colCount; idx++) {
    const top = (rawTopHeaders[idx] || '').replace(/\s+/g, ' ').trim();
    const sub = hasSubHeader ? (nextRow[idx] || '').replace(/\s+/g, ' ').trim() : '';
    let combined = top;
    if (sub) {
      if (!top || /^(?:ঠিকানা|location|address)$/i.test(top) || sub.includes(top)) {
        combined = sub;
      } else if (!top.includes(sub)) {
        combined = `${top} ${sub}`;
      }
    }
    headers.push(combined || `কলাম ${idx + 1}`);
  }

  const dataStartIdx = hasSubHeader ? headerIdx + 2 : headerIdx + 1;
  const dataRows = normalizedMatrix
    .slice(dataStartIdx)
    .filter((r) => r.some((cell) => cell.length > 0));

  const sampleText = normalizedMatrix.slice(0, 15).flat().join(' ');
  const qCount = (sampleText.match(/\?{3,}/g) || []).length;

  return {
    headers,
    rows: dataRows,
    hasCorruptedQuestionMarks: qCount >= 3,
    detectedHeaderRowIndex: headerIdx,
  };
}

export function guessColumnMapping(headers: string[]): ColumnMapping {
  const findCol = (patterns: RegExp[], fallback = -1, excludeIdx = -1): number => {
    for (const p of patterns) {
      const idx = headers.findIndex((h, i) => i !== excludeIdx && p.test(h));
      if (idx >= 0) return idx;
    }
    return fallback;
  };

  // Support positional fallback matching Rangpur SESIP layout (10 columns)
  const isRangpurShape =
    headers.length >= 9 && headers.some((h) => /email|ইমেইল/i.test(h));

  const mobileIdx = findCol(
    [/মোবাইল|ফোন|mobile|phone|contact/i],
    isRangpurShape ? 4 : -1
  );

  return {
    serialNo: findCol(
      [
        /রীট\s*আবেদনে\s*ক্রম|রিট\s*আবেদনে\s*ক্রম|রীট\s*সিরিয়াল|রিট\s*সিরিয়াল|সিরিয়াল|serial|writ\s*sl|ক্রমিক/i,
      ],
      isRangpurShape ? 1 : -1
    ),
    writNo: findCol(
      [/রিট\s*(?:পিটিশন\s*)?নং|রীট\s*(?:পিটিশন\s*)?নং|writ\s*petition|মামলা/i],
      -1
    ),
    name: findCol(
      [
        /রীটকারীর\s*বিবরণ|রিটকারীর\s*বিবরণ|আবেদনকারীর\s*(?:নাম|বিবরণ)|^নাম|সদস্যের\s*নাম|name|petitioner/i,
      ],
      isRangpurShape ? 2 : -1
    ),
    // Only auto-map standalone Designation columns (combined "পদবী, কর্মস্থল ও যোগদানের তারিখ" is parsed smartly via workplace)
    designation: findCol(
      [
        /^(?:পদবি|পদবী|designation|post)$/i,
        /(?:পদবি|পদবী|designation)(?!.*কর্মস্থল)/i,
      ],
      -1
    ),
    workplace: findCol(
      [/কর্মস্থল(?!.*জেলা)|প্রতিষ্ঠান|অফিস|workplace|institute|school/i],
      isRangpurShape ? 3 : -1
    ),
    mobile: mobileIdx,
    whatsappMobile: findCol(
      [/হোয়াটস\s*[অএ]্যাপ|হোয়াটসঅ্যাপ|whatsapp|বিকল্প/i],
      -1,
      mobileIdx
    ),
    email: findCol([/email|ইমেইল|ই-মেইল/i], isRangpurShape ? 5 : -1),
    region: findCol(
      [/^অঞ্চল$|অঞ্চল|region|বিভাগ/i],
      isRangpurShape && headers.length >= 10 ? 6 : -1
    ),
    district: findCol(
      [/কর্মস্থল\s*জেলা|^জেলা$|district/i],
      isRangpurShape ? (headers.length >= 10 ? 7 : 6) : -1
    ),
    upazila: findCol(
      [/উপজেলা|থানা|upazila|thana/i],
      isRangpurShape ? (headers.length >= 10 ? 8 : 7) : -1
    ),
    homeDistrict: findCol(
      [/নিজ\s*জেলা|স্থায়ী\s*জেলা|home\s*district/i],
      isRangpurShape ? (headers.length >= 10 ? 9 : 8) : -1
    ),
    openingBalance: findCol([/পূর্ব|জমা|opening|paid|balance/i], -1),
  };
}

function extractLineField(block: string, labelRegex: RegExp): string {
  const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (labelRegex.test(line)) {
      return line.replace(labelRegex, '').trim();
    }
  }
  return '';
}

export function buildImportPreview(
  rows: string[][],
  mapping: ColumnMapping,
  defaultDistrict: string,
  defaultWritNo = 'Writ Petition No 10621 of 2024',
  targetRegionId?: string
): ImportPreviewRow[] {
  const seenMobiles = new Set<string>();

  return rows.map((row, idx) => {
    const get = (colIdx: number) => (colIdx >= 0 && colIdx < row.length ? row[colIdx].trim() : '');

    // Smart parsing if Name cell contains multi-line Name + Father + Mother + DOB + Permanent Address (like Rangpur sheet)
    const rawNameBlock = get(mapping.name);
    const nameLines = rawNameBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const explicitNameLine = nameLines.find((l) => /^(?:নাম|Name)\s*[:\-–ঃ]/i.test(l));
    const parsedName = (explicitNameLine || nameLines[0] || rawNameBlock)
      .replace(/^(?:নাম|Name)\s*[:\-–ঃ]?\s*/i, '')
      .trim();

    const extractedHomeDist = extractLineField(
      rawNameBlock,
      /^(?:নিজ\s*জেলা|Home\s*District)\s*[:\-–ঃ]\s*/i
    );
    const extractedPermAddr = extractLineField(
      rawNameBlock,
      /^(?:স্থায়ী\s*ঠিকানা|Permanent\s*Address)\s*[:\-–ঃ]\s*/i
    );

    const rawWorkplaceBlock = get(mapping.workplace);
    const allWpLines = rawWorkplaceBlock
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const nonDateWpLines = allWpLines.filter((l) => !isJoiningDateLine(l));
    const wpLinesForLocation = nonDateWpLines.length > 0 ? nonDateWpLines : allWpLines;

    // Separate Designation & Workplace from combined cell (handles multi-line titles like "উপজেলা একাডেমিক\nসুপারভাইজার")
    let designation = clampString(get(mapping.designation), 160);
    let workplaceLines = wpLinesForLocation;

    if (!designation && wpLinesForLocation.length > 0) {
      const officeStartIdx = wpLinesForLocation.findIndex((line) =>
        /(?:জেলা\s*শিক্ষা|উপজেলা\s*(?:মাধ্যমিক|শিক্ষা)|থানা\s*মাধ্যমিক|মাধ্যমিক\s*ও\s*উচ্চ|অধিদপ্তর|শিক্ষা\s*অফিস|কার্যালয়|স্কুল|কলেজ|মাদ্রাসা|বিদ্যালয়|সংযুক্ত|অফিস(?:$|[,:\s]))/i.test(
          line
        )
      );
      if (officeStartIdx > 0) {
        designation = clampString(wpLinesForLocation.slice(0, officeStartIdx).join(' '), 160);
        workplaceLines = wpLinesForLocation.slice(officeStartIdx);
      } else if (wpLinesForLocation.length > 1) {
        designation = clampString(wpLinesForLocation[0], 160);
        workplaceLines = wpLinesForLocation.slice(1);
      }
    }

    const name = clampString(parsedName || `সদস্য #${idx + 1}`, 160);
    const rawSerial = get(mapping.serialNo);
    const serialNo = clampString(normalizeBnDigitsToAscii(rawSerial), 40);
    const writNo = clampString(get(mapping.writNo) || defaultWritNo, 80);
    const workplace = clampString(
      joinOfficeLines(workplaceLines) || wpLinesForLocation.join(', '),
      240
    );

    const rawMobileCell = get(mapping.mobile);
    const extractedMobiles = extractAllBdMobiles(rawMobileCell);
    const mobile = extractedMobiles[0] || normalizeMobile(rawMobileCell);
    const whatsappMobile =
      normalizeMobile(get(mapping.whatsappMobile)) ||
      extractedMobiles.find((m) => m !== mobile) ||
      mobile;
    const email = clampString(get(mapping.email), 150);
    const region = clampString(get(mapping.region), 80);

    const effectiveRegionId = resolveRegionIdFromLabel(region, targetRegionId);
    const preferredRegionDistricts = effectiveRegionId
      ? REGION_DISTRICTS[effectiveRegionId] || []
      : [];

    // Try extracting district from explicit column, or smartly from workplace lines (skipping dates), or defaultDistrict
    let district = canonicalizeDistrictName(clampString(get(mapping.district), 80));
    if (!district && workplaceLines.length > 0) {
      const nonAttachedLines = workplaceLines.filter((l) => !/সংযুক্ত/i.test(l));
      const primaryText = nonAttachedLines.join(' ');
      const fullText = workplaceLines.join(' ');

      const primaryDist = findMatchingDistrictInText(primaryText);
      const anyDist = findMatchingDistrictInText(fullText);

      if (primaryDist && preferredRegionDistricts.includes(primaryDist)) {
        district = primaryDist;
      } else if (anyDist && preferredRegionDistricts.includes(anyDist)) {
        district = anyDist;
      } else if (primaryDist) {
        district = primaryDist;
      } else if (anyDist) {
        district = anyDist;
      } else {
        const lastSegment = workplaceLines[workplaceLines.length - 1].split(',').pop()?.trim() || '';
        if (lastSegment && !lastSegment.includes('?') && !isJoiningDateLine(lastSegment)) {
          district = clampString(canonicalizeDistrictName(lastSegment), 80);
        }
      }
    }
    if (!district) district = defaultDistrict || 'অনির্ধারিত';

    let upazila = clampString(get(mapping.upazila), 80);
    if (!upazila && district && district !== 'অনির্ধারিত' && workplaceLines.length > 0) {
      const nonAttachedLines = workplaceLines.filter((l) => !/সংযুক্ত/i.test(l));
      upazila =
        findMatchingUpazilaInText(district, nonAttachedLines.join(' ')) ||
        findMatchingUpazilaInText(district, workplaceLines.join(' '));
    }

    const rawHomeDist =
      get(mapping.homeDistrict) ||
      extractedHomeDist ||
      (extractedPermAddr ? findMatchingDistrictInText(extractedPermAddr) || '' : '');
    const homeDistrict = clampString(canonicalizeDistrictName(rawHomeDist), 80);
    const openingBalance = toSafeInt(
      normalizeBnDigitsToAscii(get(mapping.openingBalance) || '0'),
      0,
      10000000
    );

    let valid = true;
    let error: string | undefined;

    if (!name || /^\?+$/.test(name)) {
      valid = false;
      error = 'নাম অস্পষ্ট বা ফাঁকা';
    } else if (!isValidBDMobile(mobile)) {
      valid = false;
      error = mobile ? `অবৈধ মোবাইল (${mobile})` : 'মোবাইল নম্বর নেই';
    } else if (seenMobiles.has(mobile)) {
      valid = false;
      error = 'ফাইলে ডুপ্লিকেট মোবাইল নম্বর';
    } else {
      seenMobiles.add(mobile);
    }

    return {
      rowIndex: idx + 1,
      serialNo,
      writNo,
      name,
      designation,
      workplace,
      mobile,
      whatsappMobile,
      email,
      region,
      district,
      upazila,
      homeDistrict,
      openingBalance,
      valid,
      error,
    };
  });
}

export async function exportMembersToExcel(members: Member[], filename: string) {
  const XLSX = await import('xlsx');
  const data = members.map((m, idx) => ({
    'ক্রমিক': idx + 1,
    'রিট সিরিয়াল নং': m.serialNo || '',
    'রিট পিটিশন নং': m.writNo || '',
    'সদস্যের নাম': m.name,
    'পদবি': m.designation || '',
    'বর্তমান কর্মস্থল': m.workplace || '',
    'মোবাইল নম্বর (আইডি)': m.mobile,
    'হোয়াটসঅ্যাপ নম্বর': m.whatsappMobile || m.mobile,
    'Email Address': m.email || '',
    'কর্মস্থল জেলা': m.district,
    'উপজেলা': m.upazila || '',
    'নিজ জেলা': m.homeDistrict || '',
    'পূর্বের জমা (টাকা)': m.openingBalance || 0,
    'স্ট্যাটাস': m.status,
    'মন্তব্য': m.notes || '',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Members');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportRowsToCsvUtf8(
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string
) {
  const escape = (cell: string | number) => {
    const str = String(cell ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportJsonBackup(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function resolveRegionDisplayName(regionId: string, overrideName?: string): string {
  if (overrideName?.trim()) return overrideName.trim();
  return INITIAL_REGIONS.find((r) => r.id === regionId)?.nameBn || regionId;
}

function parseSerialSortKey(serialNo?: string): { num: number; text: string } {
  const clean = normalizeBnDigitsToAscii(String(serialNo || '').trim());
  const match = clean.match(/\d+/);
  return {
    num: match ? Number(match[0]) : Number.MAX_SAFE_INTEGER,
    text: clean,
  };
}

/**
 * Sorts member financial summaries so same Region, District, and Upazila members
 * always appear side-by-side, ordered by Serial No and Name.
 */
export function sortMemberSummariesForExport(
  summaries: MemberFinancialSummary[],
  regionNameOverride?: string
): MemberFinancialSummary[] {
  return [...summaries].sort((a, b) => {
    const regA = resolveRegionDisplayName(a.member.regionId, regionNameOverride);
    const regB = resolveRegionDisplayName(b.member.regionId, regionNameOverride);
    const regCmp = regA.localeCompare(regB, 'bn');
    if (regCmp !== 0) return regCmp;

    const distCmp = (a.member.district || '').localeCompare(b.member.district || '', 'bn');
    if (distCmp !== 0) return distCmp;

    const upzCmp = (a.member.upazila || '').localeCompare(b.member.upazila || '', 'bn');
    if (upzCmp !== 0) return upzCmp;

    const serA = parseSerialSortKey(a.member.serialNo);
    const serB = parseSerialSortKey(b.member.serialNo);
    if (serA.num !== serB.num) return serA.num - serB.num;
    if (serA.text !== serB.text) return serA.text.localeCompare(serB.text, 'en');

    return (a.member.name || '').localeCompare(b.member.name || '', 'bn');
  });
}

export function buildLastPaymentDateByMember(payments: PaymentEntry[]): Map<string, string> {
  const reversedIds = new Set(
    payments
      .filter((p) => p.entryType === 'reversal' && p.reversedPaymentId)
      .map((p) => p.reversedPaymentId!)
  );
  const map = new Map<string, string>();
  for (const p of payments) {
    if (p.entryType !== 'payment' || reversedIds.has(p.id)) continue;
    const prev = map.get(p.memberId);
    if (!prev || p.paymentDate > prev) {
      map.set(p.memberId, p.paymentDate);
    }
  }
  return map;
}

function getSummaryStatusLabel(status: MemberFinancialSummary['status']): string {
  if (status === 'paid') return 'পরিশোধিত';
  if (status === 'partial') return 'আংশিক';
  return 'বকেয়া';
}

export async function exportMemberFinancialReportToExcel(
  summaries: MemberFinancialSummary[],
  payments: PaymentEntry[],
  filename: string,
  regionNameOverride?: string
) {
  const XLSX = await import('xlsx');
  const sorted = sortMemberSummariesForExport(summaries, regionNameOverride);
  const lastPayMap = buildLastPaymentDateByMember(payments);

  const data: Array<Record<string, string | number>> = sorted.map((ms, idx) => {
    const lastIso = lastPayMap.get(ms.member.id);
    return {
      'ক্রমিক': idx + 1,
      'রীট সিরিয়াল নং': ms.member.serialNo || '',
      'অঞ্চল': resolveRegionDisplayName(ms.member.regionId, regionNameOverride),
      'কর্মস্থল জেলা': ms.member.district || '',
      'সদস্যের নাম': ms.member.name,
      'পদবি': ms.member.designation || '',
      'বর্তমান কর্মস্থল': ms.member.workplace || '',
      'উপজেলা': ms.member.upazila || '',
      'নিজ জেলা': ms.member.homeDistrict || '',
      'মোবাইল নম্বর (আইডি)': ms.member.mobile,
      'হোয়াটসঅ্যাপ নম্বর': ms.member.whatsappMobile || ms.member.mobile,
      'Email Address': ms.member.email || '',
      'মোট নির্ধারিত (টাকা)': ms.totalRequired,
      'মোট জমা (শুরু থেকে এ পর্যন্ত) (টাকা)': ms.totalPaid,
      'বকেয়া (টাকা)': ms.balanceDue,
      'অবস্থা': getSummaryStatusLabel(ms.status),
      'সর্বশেষ জমার তারিখ': lastIso ? formatDateDMY(lastIso) : '—',
      'মন্তব্য': ms.member.notes || '',
    };
  });

  if (sorted.length > 0) {
    data.push({
      'ক্রমিক': '',
      'রীট সিরিয়াল নং': '',
      'অঞ্চল': '',
      'কর্মস্থল জেলা': 'সর্বমোট',
      'সদস্যের নাম': `${sorted.length} জন সদস্য`,
      'পদবি': '',
      'বর্তমান কর্মস্থল': '',
      'উপজেলা': '',
      'নিজ জেলা': '',
      'মোবাইল নম্বর (আইডি)': '',
      'হোয়াটসঅ্যাপ নম্বর': '',
      'Email Address': '',
      'মোট নির্ধারিত (টাকা)': sorted.reduce((s, m) => s + m.totalRequired, 0),
      'মোট জমা (শুরু থেকে এ পর্যন্ত) (টাকা)': sorted.reduce((s, m) => s + m.totalPaid, 0),
      'বকেয়া (টাকা)': sorted.reduce((s, m) => s + m.balanceDue, 0),
      'অবস্থা': '',
      'সর্বশেষ জমার তারিখ': '',
      'মন্তব্য': '',
    });
  }

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Financial_Report');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportMemberFinancialReportToCsv(
  summaries: MemberFinancialSummary[],
  payments: PaymentEntry[],
  filename: string,
  regionNameOverride?: string
) {
  const sorted = sortMemberSummariesForExport(summaries, regionNameOverride);
  const lastPayMap = buildLastPaymentDateByMember(payments);

  const headers = [
    'ক্রমিক',
    'রীট সিরিয়াল নং',
    'অঞ্চল',
    'কর্মস্থল জেলা',
    'সদস্যের নাম',
    'পদবি',
    'বর্তমান কর্মস্থল',
    'উপজেলা',
    'নিজ জেলা',
    'মোবাইল নম্বর (আইডি)',
    'হোয়াটসঅ্যাপ নম্বর',
    'Email Address',
    'মোট নির্ধারিত (টাকা)',
    'মোট জমা (শুরু থেকে এ পর্যন্ত) (টাকা)',
    'বকেয়া (টাকা)',
    'অবস্থা',
    'সর্বশেষ জমার তারিখ',
    'মন্তব্য',
  ];

  const rows: Array<Array<string | number>> = sorted.map((ms, idx) => {
    const lastIso = lastPayMap.get(ms.member.id);
    return [
      idx + 1,
      ms.member.serialNo || '',
      resolveRegionDisplayName(ms.member.regionId, regionNameOverride),
      ms.member.district || '',
      ms.member.name,
      ms.member.designation || '',
      ms.member.workplace || '',
      ms.member.upazila || '',
      ms.member.homeDistrict || '',
      ms.member.mobile,
      ms.member.whatsappMobile || ms.member.mobile,
      ms.member.email || '',
      ms.totalRequired,
      ms.totalPaid,
      ms.balanceDue,
      getSummaryStatusLabel(ms.status),
      lastIso ? formatDateDMY(lastIso) : '—',
      ms.member.notes || '',
    ];
  });

  if (sorted.length > 0) {
    rows.push([
      '',
      '',
      '',
      'সর্বমোট',
      `${sorted.length} জন সদস্য`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      sorted.reduce((s, m) => s + m.totalRequired, 0),
      sorted.reduce((s, m) => s + m.totalPaid, 0),
      sorted.reduce((s, m) => s + m.balanceDue, 0),
      '',
      '',
      '',
    ]);
  }

  exportRowsToCsvUtf8(headers, rows, filename);
}

export async function exportMemberDirectoryNamesReport(
  summaries: MemberFinancialSummary[],
  filename: string,
  format: 'xlsx' | 'csv',
  regionNameOverride?: string
) {
  const sorted = sortMemberSummariesForExport(summaries, regionNameOverride);
  const headers = [
    'ক্রমিক',
    'রীট সিরিয়াল নং',
    'অঞ্চল',
    'কর্মস্থল জেলা',
    'সদস্যের নাম',
    'পদবি',
    'বর্তমান কর্মস্থল',
    'উপজেলা',
    'নিজ জেলা',
    'মোবাইল নম্বর',
    'হোয়াটসঅ্যাপ নম্বর',
    'Email Address',
    'স্ট্যাটাস',
  ];

  const rows: Array<Array<string | number>> = sorted.map((ms, idx) => [
    idx + 1,
    ms.member.serialNo || '',
    resolveRegionDisplayName(ms.member.regionId, regionNameOverride),
    ms.member.district || '',
    ms.member.name,
    ms.member.designation || '',
    ms.member.workplace || '',
    ms.member.upazila || '',
    ms.member.homeDistrict || '',
    ms.member.mobile,
    ms.member.whatsappMobile || ms.member.mobile,
    ms.member.email || '',
    MEMBER_STATUS_LABELS[ms.member.status],
  ]);

  if (format === 'csv') {
    exportRowsToCsvUtf8(headers, rows, filename);
    return;
  }

  const XLSX = await import('xlsx');
  const objects = rows.map((r) => {
    const obj: Record<string, string | number> = {};
    headers.forEach((h, i) => {
      obj[h] = r[i];
    });
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(objects);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Members_List');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}
