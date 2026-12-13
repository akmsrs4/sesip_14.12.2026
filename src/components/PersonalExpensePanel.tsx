import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Lock,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  PERSONAL_CATEGORY_LABELS,
  PersonalCategory,
  PersonalEntryType,
  PersonalLedgerEntry,
} from '../types';
import { isWithinDateRange } from '../utils/calculations';
import { formatBDT, formatDateDMY, formatFriendlyError, todayISO } from '../utils/format';
import { exportRowsToCsvUtf8 } from '../utils/importExport';

interface PersonalExpensePanelProps {
  ownerName: string;
  entries: PersonalLedgerEntry[];
  loading: boolean;
  onSaveEntry: (input: {
    id?: string;
    entryType: PersonalEntryType;
    category: PersonalCategory;
    title: string;
    amount: number;
    entryDate: string;
    paymentMethod: PaymentMethod;
    note?: string;
  }) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onRefresh: () => Promise<void>;
}

const CATEGORIES = Object.keys(PERSONAL_CATEGORY_LABELS) as PersonalCategory[];
const PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

export const PersonalExpensePanel: React.FC<PersonalExpensePanelProps> = ({
  ownerName,
  entries,
  loading,
  onSaveEntry,
  onDeleteEntry,
  onRefresh,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | PersonalEntryType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PersonalCategory>('all');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');

  // Add/Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [entryType, setEntryType] = useState<PersonalEntryType>('expense');
  const [category, setCategory] = useState<PersonalCategory>('travel');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [entryDate, setEntryDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((item) => {
      if (typeFilter !== 'all' && item.entryType !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!isWithinDateRange(item.entryDate, { start: dateStart || undefined, end: dateEnd || undefined })) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.note || ''} ${PERSONAL_CATEGORY_LABELS[item.category]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, typeFilter, categoryFilter, dateStart, dateEnd, searchTerm]);

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    for (const item of filteredEntries) {
      const amt = Math.round(item.amount || 0);
      if (item.entryType === 'income') totalIncome += amt;
      else totalExpense += amt;
    }
    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      count: filteredEntries.length,
    };
  }, [filteredEntries]);

  const resetForm = () => {
    setEditingId(undefined);
    setEntryType('expense');
    setCategory('travel');
    setTitle('');
    setAmountInput('');
    setEntryDate(todayISO());
    setPaymentMethod('cash');
    setNote('');
    setError('');
  };

  const openCreateForm = (defaultType: PersonalEntryType = 'expense') => {
    resetForm();
    setEntryType(defaultType);
    setFormOpen(true);
  };

  const openEditForm = (item: PersonalLedgerEntry) => {
    setEditingId(item.id);
    setEntryType(item.entryType);
    setCategory(item.category);
    setTitle(item.title);
    setAmountInput(String(item.amount));
    setEntryDate(item.entryDate);
    setPaymentMethod(item.paymentMethod);
    setNote(item.note || '');
    setError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amt = Math.round(Number(amountInput));
    if (!title.trim()) {
      setError('হিসাবের বিবরণ বা শিরোনাম লিখুন।');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    setSaving(true);
    try {
      await onSaveEntry({
        id: editingId,
        entryType,
        category,
        title: title.trim(),
        amount: amt,
        entryDate: entryDate || todayISO(),
        paymentMethod,
        note: note.trim(),
      });
      setFormOpen(false);
      resetForm();
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'ব্যক্তিগত হিসাব সংরক্ষণ করা যায়নি।'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError('');
    try {
      await onDeleteEntry(id);
      setConfirmDeleteId(null);
    } catch (err: unknown) {
      setError(formatFriendlyError(err, 'এন্ট্রিটি মুছে ফেলা যায়নি।'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = ['তারিখ', 'ধরন', 'খাত', 'বিবরণ', 'মাধ্যম', 'পরিমাণ (টাকা)', 'নোট'];
    const rows = filteredEntries.map((e) => [
      formatDateDMY(e.entryDate),
      e.entryType === 'income' ? 'আয় / বাজেট' : 'খরচ',
      PERSONAL_CATEGORY_LABELS[e.category],
      e.title,
      PAYMENT_METHOD_LABELS[e.paymentMethod],
      e.amount,
      e.note || '',
    ]);
    exportRowsToCsvUtf8(headers, rows, `Personal_Ledger_${todayISO()}`);
  };

  return (
    <div className="space-y-6">
      {/* Official Print Header */}
      <div className="hidden print:block border-b-2 border-teal-800 pb-3 mb-4 text-center">
        <h1 className="text-base font-bold text-slate-900">ব্যক্তিগত আয় ও খরচের হিসাব</h1>
        <p className="text-xs text-slate-600">{ownerName}</p>
      </div>

      {/* Header & Privacy Note */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-slate-900">
              <Lock className="w-4 h-4 text-teal-700 shrink-0" />
              <h2 className="text-base font-semibold">আমার ব্যক্তিগত আয়-ব্যয়ের হিসাব</h2>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
              এটি শুধুমাত্র আপনার নিজের ({ownerName}) ব্যক্তিগত হিসাবের খাতা। সমিতির মূল তহবিল বা অন্য কোনো অ্যাডমিনের হিসাবের সাথে এর কোনো সম্পর্ক নেই—অন্য কোনো কর্মকর্তা বা সুপার অ্যাডমিনও আপনার এই ব্যক্তিগত তথ্য দেখতে পারবেন না।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateForm('income')}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ব্যক্তিগত আয় / বাজেট</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateForm('expense')}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন ব্যক্তিগত খরচ</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Inline Add/Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 pt-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900">
                {editingId
                  ? 'ব্যক্তিগত হিসাব সম্পাদনা করুন'
                  : entryType === 'income'
                    ? 'নতুন ব্যক্তিগত আয় / বাজেট যোগ করুন'
                    : 'নতুন ব্যক্তিগত খরচ যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                aria-label="ফর্ম বন্ধ করুন"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">ধরন</label>
                <select
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value as PersonalEntryType)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="expense">ব্যক্তিগত খরচ</option>
                  <option value="income">ব্যক্তিগত আয় / বাজেট</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">খাত</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PersonalCategory)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {PERSONAL_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">তারিখ</label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  বিবরণ / শিরোনাম *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="যেমন: যাতায়াত ভাড়া / মোবাইল বিল"
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  টাকার পরিমাণ *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={50000000}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="যেমন: 500"
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">মাধ্যম</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  নোট (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="প্রয়োজনীয় বাড়তি তথ্য লিখুন..."
                  className="w-full min-h-[38px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[38px] rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'সংরক্ষণ হচ্ছে...' : editingId ? 'হালনাগাদ করুন' : 'সংরক্ষণ করুন'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs text-emerald-800">মোট ব্যক্তিগত আয় / বাজেট</p>
          <p className="text-xl sm:text-2xl font-bold font-mono-num text-emerald-800 mt-1">
            {formatBDT(summary.totalIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
          <p className="text-xs text-red-800">মোট ব্যক্তিগত খরচ</p>
          <p className="text-xl sm:text-2xl font-bold font-mono-num text-red-700 mt-1">
            {formatBDT(summary.totalExpense)}
          </p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            summary.netBalance < 0
              ? 'border-amber-300 bg-amber-50/70'
              : 'border-teal-200 bg-teal-50/60'
          }`}
        >
          <p className="text-xs text-teal-900">ব্যক্তিগত অবশিষ্ট / নিট</p>
          <p
            className={`text-xl sm:text-2xl font-bold font-mono-num mt-1 ${
              summary.netBalance < 0 ? 'text-amber-800' : 'text-teal-900'
            }`}
          >
            {formatBDT(summary.netBalance)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">তালিকাভুক্ত এন্ট্রি</p>
          <p className="text-xl sm:text-2xl font-bold font-mono-num text-slate-900 mt-1">
            {summary.count}
          </p>
        </div>
      </div>

      {/* Filter & Export Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="বিবরণ বা নোট খুঁজুন..."
              className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | PersonalEntryType)}
            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="all">সব ধরন</option>
            <option value="expense">শুধু খরচ</option>
            <option value="income">শুধু আয় / বাজেট</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | PersonalCategory)}
            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="all">সকল খাত</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {PERSONAL_CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono-num"
              title="শুরুর তারিখ"
            />
            <span className="text-slate-400">–</span>
            <input
              type="date"
              value={dateEnd}
              onChange={(e) => setDateEnd(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono-num"
              title="শেষ তারিখ"
            />
          </div>
          {(searchTerm || typeFilter !== 'all' || categoryFilter !== 'all' || dateStart || dateEnd) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setTypeFilter('all');
                setCategoryFilter('all');
                setDateStart('');
                setDateEnd('');
              }}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              রিসেট
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRefresh()}
            disabled={loading}
            className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            {loading ? 'লোড হচ্ছে...' : 'রিফ্রেশ'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredEntries.length === 0}
            className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV ডাউনলোড</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-3 px-3 font-medium">তারিখ</th>
                <th className="py-3 px-3 font-medium">বিবরণ ও খাত</th>
                <th className="py-3 px-3 font-medium">মাধ্যম</th>
                <th className="py-3 px-3 font-medium text-right">পরিমাণ</th>
                <th className="py-3 px-3 font-medium text-right no-print">কার্যক্রম</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    ব্যক্তিগত হিসাব লোড হচ্ছে...
                  </td>
                </tr>
              ) : filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    কোনো ব্যক্তিগত হিসাব পাওয়া যায়নি। উপরের “নতুন ব্যক্তিগত খরচ” বাটনে ক্লিক করে শুরু করুন।
                  </td>
                </tr>
              ) : (
                filteredEntries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-mono-num text-slate-600 whitespace-nowrap">
                      {formatDateDMY(item.entryDate)}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {item.entryType === 'income' ? 'আয় / বাজেট' : 'খরচ'} ·{' '}
                        {PERSONAL_CATEGORY_LABELS[item.category]}
                        {item.note ? ` · ${item.note}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {PAYMENT_METHOD_LABELS[item.paymentMethod]}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                        item.entryType === 'income' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.entryType === 'income' ? '+' : '-'} {formatBDT(item.amount)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap no-print">
                      {confirmDeleteId === item.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleDelete(item.id)}
                            className="text-red-700 font-semibold hover:underline cursor-pointer"
                          >
                            {deletingId === item.id ? 'মুছছে...' : 'নিশ্চিত মুছুন'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-slate-500 hover:underline cursor-pointer"
                          >
                            না
                          </button>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>এডিট</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1 text-red-600 hover:text-red-800 font-medium cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>মুছুন</span>
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
