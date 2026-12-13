import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { Member } from '../types';
import { getDistrictsForRegion } from '../utils/bdDistricts';
import { formatFriendlyError, normalizeMobile } from '../utils/format';
import {
  buildImportPreview,
  ColumnMapping,
  guessColumnMapping,
  ImportPreviewRow,
  ParsedSpreadsheet,
  parseExcelOrCsvFile,
} from '../utils/importExport';

interface ImportWizardModalProps {
  regionId?: string;
  regionName: string;
  existingMembers: Member[];
  onImportRows: (
    rows: Array<
      Omit<Member, 'id' | 'regionId' | 'createdAt' | 'updatedAt' | 'updatedByUid'>
    >
  ) => Promise<{ created: number; updated: number }>;
  onClose: () => void;
}

const MAPPING_FIELDS: Array<{ key: keyof ColumnMapping; label: string; required?: boolean }> = [
  { key: 'name', label: 'সদস্যের নাম / বিবরণ', required: true },
  { key: 'mobile', label: 'মোবাইল নম্বর (আইডি)', required: true },
  { key: 'district', label: 'কর্মস্থল জেলা', required: true },
  { key: 'upazila', label: 'উপজেলা / থানা' },
  { key: 'homeDistrict', label: 'নিজ জেলা' },
  { key: 'region', label: 'অঞ্চল (ঐচ্ছিক ফিল্টার)' },
  { key: 'email', label: 'Email Address' },
  { key: 'serialNo', label: 'রীট আবেদনে ক্রম / সিরিয়াল' },
  { key: 'writNo', label: 'রিট পিটিশন নং' },
  { key: 'designation', label: 'আলাদা পদবি কলাম' },
  { key: 'workplace', label: 'পদবী ও কর্মস্থল' },
  { key: 'whatsappMobile', label: 'আলাদা হোয়াটসঅ্যাপ কলাম' },
  { key: 'openingBalance', label: 'পূর্বের জমা (টাকা)' },
];

export const ImportWizardModal: React.FC<ImportWizardModalProps> = ({
  regionId,
  regionName,
  existingMembers,
  onImportRows,
  onClose,
}) => {
  const [parsed, setParsed] = useState<ParsedSpreadsheet | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [defaultDistrict, setDefaultDistrict] = useState('');
  const [defaultWritNo, setDefaultWritNo] = useState('Writ Petition No 10621 of 2024');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [skipExisting, setSkipExisting] = useState<boolean>(true);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null);
  const [error, setError] = useState('');

  const districtOptions = useMemo(() => getDistrictsForRegion(regionId), [regionId]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setResult(null);
    setRegionFilter('all');
    setFileName(file.name);
    try {
      const sheet = await parseExcelOrCsvFile(file);
      if (sheet.rows.length === 0) {
        setError('ফাইলে কোনো ডাটা সারি পাওয়া যায়নি।');
        setParsed(null);
        return;
      }
      const guessed = guessColumnMapping(sheet.headers);
      setParsed(sheet);
      setMapping(guessed);

      // If file contains an "অঞ্চল" column with multiple regions and one matches current target regionName, pre-select it
      if (guessed.region >= 0) {
        const uniq = Array.from(
          new Set(
            sheet.rows
              .map((r) => (r[guessed.region] || '').trim())
              .filter(Boolean)
          )
        );
        const normTarget = regionName.replace(/\s*অঞ্চল\s*/g, '').trim();
        const matched = uniq.find(
          (v) => v === regionName || v === normTarget || regionName.includes(v)
        );
        if (uniq.length > 1 && matched) {
          setRegionFilter(matched);
        }
      }
    } catch {
      setError('ফাইলটি পড়া যায়নি। অনুগ্রহ করে সঠিক .xlsx অথবা UTF-8 .csv ফাইল আপলোড করুন।');
    }
  };

  const rawPreviewRows: ImportPreviewRow[] = useMemo(() => {
    if (!parsed || !mapping) return [];
    return buildImportPreview(parsed.rows, mapping, defaultDistrict, defaultWritNo, regionId);
  }, [parsed, mapping, defaultDistrict, defaultWritNo, regionId]);

  const fileRegions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rawPreviewRows) {
      if (r.region) set.add(r.region);
    }
    return Array.from(set);
  }, [rawPreviewRows]);

  const previewRows = useMemo(() => {
    if (regionFilter === 'all') return rawPreviewRows;
    return rawPreviewRows.filter((r) => r.region === regionFilter);
  }, [rawPreviewRows, regionFilter]);

  const existingByMobile = useMemo(
    () => new Map(existingMembers.map((m) => [normalizeMobile(m.mobile), m])),
    [existingMembers]
  );

  const validRows = useMemo(() => previewRows.filter((r) => r.valid), [previewRows]);
  const rowsToImport = useMemo(() => {
    if (!skipExisting) return validRows;
    return validRows.filter((r) => !existingByMobile.has(normalizeMobile(r.mobile)));
  }, [validRows, skipExisting, existingByMobile]);

  const skippedExistingCount = validRows.length - rowsToImport.length;
  const invalidCount = previewRows.length - validRows.length;

  const handleDownloadSample = async () => {
    try {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.aoa_to_sheet([
        [
          'ক্রম',
          'রীট আবেদনে ক্রম',
          'রীটকারীর বিবরণ',
          'পদবী, কর্মস্থল ও যোগদানের তারিখ',
          'মোবাইল ও হোয়াটস এপ্স নম্বর',
          'Email Address',
          'অঞ্চল',
          'ঠিকানা',
          '',
          '',
        ],
        ['', '', '', '', '', '', '', 'কর্মস্থল জেলা', 'উপজেলা', 'নিজ জেলা'],
        [
          '১',
          '১২',
          'নাম- মো: আবুল কালাম আজাদ\nপিতা-\nমাতা-\nজন্ম তারিখ:\nস্থায়ী ঠিকানা',
          'উপজেলা একাডেমিক\nসুপারভাইজার\nউপজেলা মাধ্যমিক শিক্ষা\nঅফিস, মিঠাপুকুর, রংপুর',
          '০১৭১২৩৪৫৬৭৮',
          'example@gmail.com',
          regionName,
          '',
          '',
          '',
        ],
      ]);
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } },
        { s: { r: 0, c: 1 }, e: { r: 1, c: 1 } },
        { s: { r: 0, c: 2 }, e: { r: 1, c: 2 } },
        { s: { r: 0, c: 3 }, e: { r: 1, c: 3 } },
        { s: { r: 0, c: 4 }, e: { r: 1, c: 4 } },
        { s: { r: 0, c: 5 }, e: { r: 1, c: 5 } },
        { s: { r: 0, c: 6 }, e: { r: 1, c: 6 } },
        { s: { r: 0, c: 7 }, e: { r: 0, c: 9 } },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Members');
      XLSX.writeFile(wb, 'SESIP_Member_Import_Template.xlsx');
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'নমুনা ফাইল ডাউনলোড করা যায়নি।'));
    }
  };

  const handleConfirmImport = async () => {
    if (rowsToImport.length === 0) {
      setError('ইম্পোর্ট করার মতো কোনো নতুন বা বৈধ সারি নেই।');
      return;
    }
    setImporting(true);
    setError('');
    try {
      const payload = rowsToImport.map((r) => ({
        serialNo: r.serialNo,
        writNo: r.writNo,
        name: r.name,
        designation: r.designation,
        workplace: r.workplace,
        mobile: r.mobile,
        whatsappMobile: r.whatsappMobile,
        email: r.email,
        district: r.district,
        upazila: r.upazila,
        homeDistrict: r.homeDistrict,
        openingBalance: r.openingBalance,
        status: 'active' as const,
        notes: '',
      }));
      const res = await onImportRows(payload);
      setResult(res);
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'ইম্পোর্ট সম্পন্ন করা যায়নি।'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-5 h-5 text-teal-700 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                Excel (.xlsx) ও UTF-8 CSV সদস্য তালিকা ইম্পোর্ট
              </h3>
              <p className="text-xs text-slate-500 truncate">টার্গেট অফিস/অঞ্চল: {regionName}</p>
            </div>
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

        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-emerald-800">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <p className="text-sm font-medium">
                  ইম্পোর্ট সম্পন্ন হয়েছে: নতুন যুক্ত {result.created} জন, তথ্য হালনাগাদ {result.updated} জন।
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 cursor-pointer"
              >
                সম্পন্ন
              </button>
            </div>
          )}

          <div className="rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-teal-900">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              পূর্বের রংপুর এক্সেল ফরম্যাট (<strong>ক্রম, রীট আবেদনে ক্রম, রীটকারীর বিবরণ, পদবী ও কর্মস্থল, মোবাইল ও হোয়াটস এপ্স, Email Address, অঞ্চল, কর্মস্থল জেলা, উপজেলা, নিজ জেলা</strong>) সরাসরি সমর্থিত। ইম্পোর্ট শুধুমাত্র নির্বাচিত <strong>{regionName}</strong> অফিসে হবে—অন্য অঞ্চলের কোনো তথ্য পরিবর্তন হবে না।
            </p>
          </div>

          {/* Upload & Template Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>ফাইল নির্বাচন করুন (.xlsx / .csv)</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-slate-600">
                {fileName ? `নির্বাচিত: ${fileName}` : 'কোনো ফাইল নির্বাচন করা হয়নি'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>নমুনা Excel টেমপ্লেট ডাউনলোড</span>
            </button>
          </div>

          {parsed?.hasCorruptedQuestionMarks && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold mb-1">ফাইলে বাংলা লেখা ভাঙা (`???`) হিসেবে শনাক্ত হয়েছে</p>
                <p className="leading-relaxed">
                  এক্সেল থেকে সাধারণ CSV-তে সেভ করলে বাংলা লেখা `???` হয়ে যায়। সঠিক বাংলা নাম ও ঠিকানা পেতে মূল ফাইলটি Excel থেকে সরাসরি <strong>.xlsx</strong> অথবা <strong>CSV UTF-8 (Comma delimited)</strong> ফরম্যাটে সেভ করে আপলোড করুন।
                </p>
              </div>
            </div>
          )}

          {parsed && mapping && (
            <>
              {/* Defaults & Safety Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-xl border border-slate-200 p-4 bg-white">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ডিফল্ট কর্মস্থল জেলা (যদি ফাইলে ফাঁকা থাকে)
                  </label>
                  <select
                    value={defaultDistrict}
                    onChange={(e) => setDefaultDistrict(e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                  >
                    <option value="">— উল্লেখ করা হয়নি / জেলা নির্ধারিত নয় —</option>
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    ডিফল্ট রিট পিটিশন নম্বর
                  </label>
                  <input
                    type="text"
                    value={defaultWritNo}
                    onChange={(e) => setDefaultWritNo(e.target.value)}
                    className="w-full min-h-[38px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
                {fileRegions.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ফাইলের অঞ্চল কলাম ফিল্টার
                    </label>
                    <select
                      value={regionFilter}
                      onChange={(e) => setRegionFilter(e.target.value)}
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                    >
                      <option value="all">সকল অঞ্চলের সারি ({rawPreviewRows.length})</option>
                      {fileRegions.map((reg) => (
                        <option key={reg} value={reg}>
                          শুধু {reg} ({rawPreviewRows.filter((r) => r.region === reg).length})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="sm:col-span-2 lg:col-span-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={skipExisting}
                      onChange={(e) => setSkipExisting(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span className="font-medium">
                      বিদ্যমান সদস্যদের তথ্য অপরিবর্তিত রাখুন (শুধু নতুন সদস্য যোগ হবে)
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-800 mb-2">
                  কলাম ম্যাপিং যাচাই করুন
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {MAPPING_FIELDS.map((field) => (
                    <div key={field.key} className="rounded-lg border border-slate-200 p-2 bg-slate-50">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        {field.label} {field.required && <span className="text-red-600">*</span>}
                      </label>
                      <select
                        value={mapping[field.key]}
                        onChange={(e) =>
                          setMapping({ ...mapping, [field.key]: Number(e.target.value) })
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value={-1}>— নির্বাচন নেই —</option>
                        {parsed.headers.map((h, idx) => (
                          <option key={idx} value={idx}>
                            {idx + 1}. {h.slice(0, 28)}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Preview Table */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    প্রিভিউ ({previewRows.length}টি সারি)
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-emerald-700 font-medium">
                      ইম্পোর্ট হবে: {rowsToImport.length}
                    </span>
                    {skippedExistingCount > 0 && (
                      <span className="text-slate-600 font-medium">
                        অপরিবর্তিত (বিদ্যমান): {skippedExistingCount}
                      </span>
                    )}
                    {invalidCount > 0 && (
                      <span className="text-red-600 font-medium">ত্রুটিপূর্ণ/বাদ: {invalidCount}</span>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto max-h-64 rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-2.5">#</th>
                        <th className="py-2 px-2.5">ক্রম</th>
                        <th className="py-2 px-2.5">নাম ও পদবি</th>
                        <th className="py-2 px-2.5">মোবাইল</th>
                        <th className="py-2 px-2.5">জেলা ও উপজেলা</th>
                        <th className="py-2 px-2.5">নিজ জেলা</th>
                        <th className="py-2 px-2.5">অবস্থা</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewRows.slice(0, 60).map((r) => (
                        <tr key={r.rowIndex} className={r.valid ? '' : 'bg-red-50/50'}>
                          <td className="py-1.5 px-2.5 font-mono-num text-slate-500">{r.rowIndex}</td>
                          <td className="py-1.5 px-2.5 font-mono-num text-slate-600">
                            {r.serialNo || '—'}
                          </td>
                          <td className="py-1.5 px-2.5">
                            <p className="font-medium text-slate-900">{r.name}</p>
                            {r.designation && (
                              <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                                {r.designation}
                              </p>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono-num">{r.mobile || '—'}</td>
                          <td className="py-1.5 px-2.5">
                            <span>{r.district}</span>
                            {r.upazila && (
                              <span className="block text-[11px] text-slate-500">{r.upazila}</span>
                            )}
                          </td>
                          <td className="py-1.5 px-2.5">{r.homeDistrict || '—'}</td>
                          <td className="py-1.5 px-2.5">
                            {r.valid ? (
                              (() => {
                                const ex = existingByMobile.get(normalizeMobile(r.mobile));
                                if (!ex) {
                                  return <span className="text-emerald-700 font-medium">নতুন</span>;
                                }
                                if (skipExisting) {
                                  return (
                                    <span className="text-slate-600">
                                      বিদ্যমান (অপরিবর্তিত)
                                    </span>
                                  );
                                }
                                if (ex.status === 'transferred' || ex.status === 'inactive') {
                                  return (
                                    <span className="text-amber-700">
                                      আপডেট (স্ট্যাটাস অক্ষত থাকবে)
                                    </span>
                                  );
                                }
                                return <span className="text-emerald-700">আপডেট হবে</span>;
                              })()
                            ) : (
                              <span className="text-red-600">{r.error}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {previewRows.length > 60 && (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    প্রিভিউতে প্রথম ৬০টি সারি দেখানো হচ্ছে; নিশ্চিত করলে বাছাইকৃত বৈধ ({rowsToImport.length}টি) সারি ইম্পোর্ট হবে।
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        <div className="shrink-0 flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            বন্ধ করুন
          </button>
          <button
            type="button"
            disabled={importing || rowsToImport.length === 0 || Boolean(result)}
            onClick={handleConfirmImport}
            className="min-h-[40px] rounded-lg bg-teal-700 px-5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
          >
            {importing ? 'ইম্পোর্ট হচ্ছে...' : `ইম্পোর্ট করুন (${rowsToImport.length} জন)`}
          </button>
        </div>
      </div>
    </div>
  );
};
