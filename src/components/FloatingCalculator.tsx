import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, Check, Copy, Delete, History, X } from 'lucide-react';

interface FloatingCalculatorProps {
  open: boolean;
  onClose: () => void;
}

type Operator = '+' | '-' | '*' | '/';

interface CalcHistoryItem {
  expression: string;
  result: string;
}

const OP_SYMBOLS: Record<Operator, string> = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷',
};

function computeBinary(a: number, b: number, op: Operator): number | 'ERR' {
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '*') return a * b;
  if (b === 0) return 'ERR';
  return a / b;
}

function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return 'ত্রুটি';
  const rounded = Math.round(num * 1e10) / 1e10;
  return String(rounded).slice(0, 16);
}

export const FloatingCalculator: React.FC<FloatingCalculatorProps> = ({ open, onClose }) => {
  const [display, setDisplay] = useState('0');
  const [accumulator, setAccumulator] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<Operator | null>(null);
  const [waitingForNext, setWaitingForNext] = useState(false);
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);

  const clearAll = useCallback(() => {
    setDisplay('0');
    setAccumulator(null);
    setPendingOp(null);
    setWaitingForNext(false);
  }, []);

  const inputDigit = useCallback(
    (digit: string) => {
      setDisplay((prev) => {
        if (prev === 'ত্রুটি' || waitingForNext) {
          setWaitingForNext(false);
          return digit;
        }
        if (prev === '0') return digit;
        if (prev.length >= 15) return prev;
        return prev + digit;
      });
    },
    [waitingForNext]
  );

  const inputDecimal = useCallback(() => {
    if (waitingForNext || display === 'ত্রুটি') {
      setDisplay('0.');
      setWaitingForNext(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay((prev) => prev + '.');
    }
  }, [display, waitingForNext]);

  const handleBackspace = useCallback(() => {
    if (waitingForNext || display === 'ত্রুটি') {
      setDisplay('0');
      setWaitingForNext(false);
      return;
    }
    setDisplay((prev) => {
      if (prev.length <= 1 || (prev.length === 2 && prev.startsWith('-'))) return '0';
      return prev.slice(0, -1);
    });
  }, [display, waitingForNext]);

  const handleToggleSign = useCallback(() => {
    if (display === '0' || display === 'ত্রুটি') return;
    setDisplay((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
  }, [display]);

  const handlePercent = useCallback(() => {
    const current = Number(display);
    if (!Number.isFinite(current)) return;
    if (accumulator !== null && pendingOp && (pendingOp === '+' || pendingOp === '-')) {
      const pctVal = (accumulator * current) / 100;
      setDisplay(formatCalcNumber(pctVal));
    } else {
      setDisplay(formatCalcNumber(current / 100));
    }
  }, [display, accumulator, pendingOp]);

  const handleOperator = useCallback(
    (nextOp: Operator) => {
      const current = Number(display);
      if (!Number.isFinite(current)) {
        clearAll();
        return;
      }
      if (accumulator === null) {
        setAccumulator(current);
        setPendingOp(nextOp);
        setWaitingForNext(true);
        return;
      }
      if (waitingForNext) {
        setPendingOp(nextOp);
        return;
      }
      if (pendingOp) {
        const res = computeBinary(accumulator, current, pendingOp);
        if (res === 'ERR') {
          setDisplay('ত্রুটি');
          setAccumulator(null);
          setPendingOp(null);
          setWaitingForNext(true);
          return;
        }
        const formatted = formatCalcNumber(res);
        setDisplay(formatted);
        setAccumulator(res);
        setPendingOp(nextOp);
        setWaitingForNext(true);
      }
    },
    [display, accumulator, pendingOp, waitingForNext, clearAll]
  );

  const handleEquals = useCallback(() => {
    if (accumulator === null || !pendingOp) return;
    const current = Number(display);
    if (!Number.isFinite(current)) return;
    const res = computeBinary(accumulator, current, pendingOp);
    if (res === 'ERR') {
      setDisplay('ত্রুটি');
      setAccumulator(null);
      setPendingOp(null);
      setWaitingForNext(true);
      return;
    }
    const formatted = formatCalcNumber(res);
    const expr = `${formatCalcNumber(accumulator)} ${OP_SYMBOLS[pendingOp]} ${formatCalcNumber(current)}`;
    setHistory((prev) => [{ expression: expr, result: formatted }, ...prev.slice(0, 4)]);
    setDisplay(formatted);
    setAccumulator(null);
    setPendingOp(null);
    setWaitingForNext(true);
  }, [accumulator, pendingOp, display]);

  const handleCopyResult = async () => {
    if (display === 'ত্রুটি') return;
    try {
      await navigator.clipboard.writeText(display);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        if (e.key === 'Escape') {
          onClose();
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        inputDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        inputDecimal();
      } else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') {
        e.preventDefault();
        handleOperator(e.key as Operator);
      } else if (e.key === '%') {
        e.preventDefault();
        handlePercent();
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Delete' || e.key.toLowerCase() === 'c') {
        e.preventDefault();
        clearAll();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    open,
    onClose,
    inputDigit,
    inputDecimal,
    handleOperator,
    handlePercent,
    handleEquals,
    handleBackspace,
    clearAll,
  ]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="ভাসমান ক্যালকুলেটর"
      className="fixed bottom-4 right-4 z-40 w-[calc(100vw-1.5rem)] max-w-[310px] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden no-print"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
          <Calculator className="w-4 h-4 text-teal-700" />
          <span>ক্যালকুলেটর</span>
        </div>
        <div className="flex items-center gap-1">
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((s) => !s)}
              title="হিসাবের হিস্ট্রি"
              className={`min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-xs cursor-pointer ${
                showHistory ? 'bg-teal-100 text-teal-800' : 'text-slate-500 hover:bg-slate-200/70'
              }`}
            >
              <History className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="ক্যালকুলেটর বন্ধ করুন"
            className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Optional History Strip */}
      {showHistory && history.length > 0 && (
        <div className="border-b border-slate-200 bg-slate-50/70 px-3 py-2 max-h-32 overflow-y-auto divide-y divide-slate-100">
          {history.map((h, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setDisplay(h.result);
                setWaitingForNext(false);
                setShowHistory(false);
              }}
              className="w-full py-1.5 flex items-center justify-between text-[11px] hover:bg-slate-100 px-1 rounded cursor-pointer"
            >
              <span className="font-mono-num text-slate-500">{h.expression} =</span>
              <span className="font-mono-num font-semibold text-slate-900">{h.result}</span>
            </button>
          ))}
        </div>
      )}

      {/* Display */}
      <div className="bg-slate-900 text-white px-4 py-3 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 min-h-[16px]">
          <span className="font-mono-num truncate">
            {accumulator !== null && pendingOp
              ? `${formatCalcNumber(accumulator)} ${OP_SYMBOLS[pendingOp]}`
              : 'হিসাব করুন'}
          </span>
          <button
            type="button"
            onClick={handleCopyResult}
            className="inline-flex items-center gap-1 text-[10px] text-teal-300 hover:text-teal-200 cursor-pointer shrink-0"
            title="ফলাফল কপি করুন"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'কপি হয়েছে' : 'কপি'}</span>
          </button>
        </div>
        <div className="text-right font-mono-num text-2xl font-bold tracking-tight truncate">
          {display}
        </div>
      </div>

      {/* Keypad */}
      <div className="p-3 grid grid-cols-4 gap-1.5 bg-white">
        <button
          type="button"
          onClick={clearAll}
          className="min-h-[42px] rounded-xl bg-red-50 text-red-700 font-semibold text-xs hover:bg-red-100 cursor-pointer"
        >
          C
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="মুছুন"
          className="min-h-[42px] rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs flex items-center justify-center hover:bg-slate-200 cursor-pointer"
        >
          <Delete className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handlePercent}
          className="min-h-[42px] rounded-xl bg-slate-100 text-slate-700 font-mono-num font-semibold text-sm hover:bg-slate-200 cursor-pointer"
        >
          %
        </button>
        <button
          type="button"
          onClick={() => handleOperator('/')}
          className={`min-h-[42px] rounded-xl font-mono-num font-bold text-base cursor-pointer ${
            pendingOp === '/' && waitingForNext
              ? 'bg-teal-700 text-white'
              : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
          }`}
        >
          ÷
        </button>

        {['7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white text-slate-900 font-mono-num font-semibold text-sm hover:bg-slate-50 cursor-pointer"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('*')}
          className={`min-h-[42px] rounded-xl font-mono-num font-bold text-base cursor-pointer ${
            pendingOp === '*' && waitingForNext
              ? 'bg-teal-700 text-white'
              : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
          }`}
        >
          ×
        </button>

        {['4', '5', '6'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white text-slate-900 font-mono-num font-semibold text-sm hover:bg-slate-50 cursor-pointer"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('-')}
          className={`min-h-[42px] rounded-xl font-mono-num font-bold text-base cursor-pointer ${
            pendingOp === '-' && waitingForNext
              ? 'bg-teal-700 text-white'
              : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
          }`}
        >
          −
        </button>

        {['1', '2', '3'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white text-slate-900 font-mono-num font-semibold text-sm hover:bg-slate-50 cursor-pointer"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('+')}
          className={`min-h-[42px] rounded-xl font-mono-num font-bold text-base cursor-pointer ${
            pendingOp === '+' && waitingForNext
              ? 'bg-teal-700 text-white'
              : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
          }`}
        >
          +
        </button>

        <button
          type="button"
          onClick={handleToggleSign}
          className="min-h-[42px] rounded-xl border border-slate-200 bg-white text-slate-700 font-mono-num font-semibold text-sm hover:bg-slate-50 cursor-pointer"
        >
          ±
        </button>
        <button
          type="button"
          onClick={() => inputDigit('0')}
          className="min-h-[42px] rounded-xl border border-slate-200 bg-white text-slate-900 font-mono-num font-semibold text-sm hover:bg-slate-50 cursor-pointer"
        >
          0
        </button>
        <button
          type="button"
          onClick={inputDecimal}
          className="min-h-[42px] rounded-xl border border-slate-200 bg-white text-slate-900 font-mono-num font-bold text-base hover:bg-slate-50 cursor-pointer"
        >
          .
        </button>
        <button
          type="button"
          onClick={handleEquals}
          className="min-h-[42px] rounded-xl bg-teal-700 text-white font-mono-num font-bold text-base hover:bg-teal-800 cursor-pointer"
        >
          =
        </button>
      </div>
    </div>
  );
};
