import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'sesip_install_banner_dismissed';

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (isInstalled || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage failures in restricted browsers
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <>
      <div className="no-print w-full bg-[#064e3b] text-white border-b border-emerald-800/80 px-3 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="h-8 w-8 rounded-lg bg-emerald-800/80 border border-emerald-700/80 flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4 text-amber-300" />
            </div>
            <p className="text-xs sm:text-sm font-medium text-emerald-50 leading-snug truncate">
              ফোনে <span className="font-semibold text-white">সেসিপ কল্যাণ সমিতি</span> অ্যাপ ইনস্টল করুন
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 active:bg-amber-500 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold text-slate-950 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ইনস্টল</span>
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="বন্ধ করুন"
              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-800/60 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {showGuide && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4">
          <div className="w-full max-w-md max-h-[calc(100dvh-1rem)] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 bg-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">ফোনে অ্যাপ ইনস্টল করার নিয়ম</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="বন্ধ করুন"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6">
              {isInAppBrowser ? (
                <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    আপনি মেসেঞ্জার বা অ্যাপ-ভেতরের ব্রাউজারে লিংকটি খুলেছেন। এখান থেকে সরাসরি ইনস্টল বাটন কাজ না করলে নিচের ২টি ধাপ অনুসরণ করুন:
                  </p>
                  <ol className="space-y-2 text-xs sm:text-sm list-decimal list-inside text-slate-700">
                    <li>
                      উপরের ডান কোণার <strong>⋯</strong> (বা <strong>⋮</strong>) মেনুতে ট্যাপ করে{' '}
                      <strong>Open in Chrome</strong> বা <strong>Open in Browser</strong> নির্বাচন করুন।
                    </li>
                    <li>
                      Chrome ব্রাউজারে খোলার পর উপরের <strong>ইনস্টল</strong> বাটনে ট্যাপ করুন অথবা{' '}
                      <strong>⋮ মেনু &gt; Install app / Add to Home screen</strong> চাপুন।
                    </li>
                  </ol>
                </div>
              ) : isIOS ? (
                <div className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <p>iPhone বা iPad-এ হোম স্ক্রিনে অ্যাপ হিসেবে যুক্ত করতে:</p>
                  <ol className="space-y-2 list-decimal list-inside">
                    <li>
                      Safari ব্রাউজারের নিচে (বা উপরে) থাকা <strong>Share (↑)</strong> আইকনে ট্যাপ করুন।
                    </li>
                    <li>
                      নিচে স্ক্রল করে <strong>Add to Home Screen</strong> অপশনটি নির্বাচন করুন এবং{' '}
                      <strong>Add</strong> চাপুন।
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <p>আপনার ব্রাউজার থেকে সরাসরি ইনস্টল করতে নিচের ধাপটি অনুসরণ করুন:</p>
                  <ol className="space-y-2 list-decimal list-inside">
                    <li>
                      ব্রাউজারের উপরের ডান কোণায় থাকা <strong>⋮ (৩-ডট মেনু)</strong> বা ঠিকানার ঘরের ডানপাশে থাকা ইনস্টল আইকনে ট্যাপ করুন।
                    </li>
                    <li>
                      তালিকা থেকে <strong>Install app</strong> বা <strong>Add to Home screen</strong> নির্বাচন করুন।
                    </li>
                  </ol>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-6 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'লিংক কপি হয়েছে' : 'লিংক কপি করুন'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] rounded-lg bg-teal-700 px-5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
