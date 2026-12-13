import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 min-h-[40px] rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>অ্যাপ ইনস্টল</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>হোম স্ক্রিনে যুক্ত করুন</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
            <div className="w-full max-w-sm max-h-[calc(100dvh-1rem)] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="shrink-0 flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-5 bg-white">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">iPhone / iPad-এ ইনস্টল করুন</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="বন্ধ করুন"
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-5">
                <p className="text-sm text-slate-600 leading-relaxed">
                  ১. Safari ব্রাউজারের নিচে বা উপরে থাকা <strong>Share</strong> বাটনে ট্যাপ করুন।
                  <br />
                  ২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।
                </p>
              </div>
              <div className="shrink-0 border-t border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5">
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-full min-h-[40px] rounded-lg bg-teal-700 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  বুঝেছি
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
