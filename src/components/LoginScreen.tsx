import React, { useState } from 'react';
import { Eye, EyeOff, FlaskConical, KeyRound, Lock, Phone, ShieldCheck } from 'lucide-react';
import { loginWithGoogle, loginWithMobileAndPassword } from '../firebase';
import { hasExtraMobileDigits, normalizeMobile } from '../utils/format';
import { DeveloperFooter } from './DeveloperFooter';

interface LoginScreenProps {
  onEnterSandbox: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onEnterSandbox }) => {
  const [mode, setMode] = useState<'mobile' | 'google'>('mobile');
  const [mobileInput, setMobileInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleMobileLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!mobileInput.includes('@') && hasExtraMobileDigits(mobileInput)) {
      setError('মোবাইল নম্বরে ১১ ডিজিটের বেশি অঙ্ক রয়েছে। সঠিক ১১ ডিজিটের নম্বর দিন।');
      return;
    }
    const cleaned = mobileInput.includes('@') ? mobileInput.trim() : normalizeMobile(mobileInput);
    if (!cleaned || (!cleaned.includes('@') && cleaned.length !== 11)) {
      setError('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
      return;
    }
    if (!password) {
      setError('অ্যাডমিন নির্ধারিত পাসওয়ার্ড লিখুন।');
      return;
    }
    setLoading(true);
    try {
      await loginWithMobileAndPassword(cleaned, password);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        setError('মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।');
      } else if (msg.includes('operation-not-allowed')) {
        setError('মোবাইল ও পাসওয়ার্ড লগইন বর্তমানে সক্রিয় নেই। অনুগ্রহ করে Google অ্যাকাউন্ট দিয়ে লগইন করুন অথবা অ্যাডমিনের সাথে যোগাযোগ করুন।');
      } else {
        setError('লগইন করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Google লগইন সম্পন্ন হয়নি। পপ-আপ ব্লক করা থাকলে অনুগ্রহ করে অনুমতি দিন।');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 bg-slate-50 flex flex-col justify-between p-3 sm:p-6 lg:p-8 overflow-x-hidden">
      <div className="max-w-5xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-stretch">
        {/* Left Institutional Context Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-5 sm:mb-6">
              <div className="h-11 w-11 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                  সেসিপ জনবল কল্যাণ সমিতি
                </h1>
                <p className="text-xs text-slate-500">
                  মাধ্যমিক ও উচ্চ শিক্ষা অধিদপ্তর (SESIP)
                </p>
              </div>
            </div>

            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 leading-snug mb-3 sm:mb-4">
              আঞ্চলিক ও অফিসভিত্তিক সদস্য এবং মামলা তহবিল ব্যবস্থাপনা
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-6 sm:mb-8">
              রাজস্ব খাতে স্থানান্তরের মামলা পরিচালনার জন্য সকল অঞ্চল ও থানা মাধ্যমিক অফিসের সদস্যদের তথ্য, সমহারে কিস্তি আদায়, বকেয়া ও ব্যয়ের নিখুঁত হিসাব এবং হোয়াটসঅ্যাপে মেয়াদোত্তীর্ণ রিপোর্ট পাঠানোর নিরাপদ ক্লাউড পোর্টাল।
            </p>

            <div className="space-y-3.5 sm:space-y-4 border-t border-slate-100 pt-5 sm:pt-6">
              <div className="flex items-start gap-3">
                <span className="font-mono-num text-xs font-semibold text-teal-700 mt-0.5">০১</span>
                <div>
                  <p className="text-sm font-medium text-slate-800">১০টি অফিস/অঞ্চল ও ডাইনামিক সম্প্রসারণ</p>
                  <p className="text-xs text-slate-500">৯টি আঞ্চলিক অফিস ও থানা মাধ্যমিক অফিসসহ নতুন অফিস যোগের সুবিধা</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono-num text-xs font-semibold text-teal-700 mt-0.5">০২</span>
                <div>
                  <p className="text-sm font-medium text-slate-800">সমহারে কিস্তি, বকেয়া ও স্বচ্ছ ব্যয়ের লেজার</p>
                  <p className="text-xs text-slate-500">ডুপ্লিকেট রসিদ ও ওভারড্রাফট প্রতিরোধসহ অডিট লগ সংরক্ষণ</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="font-mono-num text-xs font-semibold text-teal-700 mt-0.5">০৩</span>
                <div>
                  <p className="text-sm font-medium text-slate-800">সময়-নিয়ন্ত্রিত হোয়াটসঅ্যাপ রিপোর্ট লিংক</p>
                  <p className="text-xs text-slate-500">অ্যাডমিন নির্ধারিত ১ ঘণ্টা বা ২৪ ঘণ্টা পর লিংক স্বয়ংক্রিয়ভাবে অকার্যকর</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 sm:mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">নিরাপদ অনলাইন সংরক্ষণ ও রোল-ভিত্তিক নিরাপত্তা</span>
            <button
              type="button"
              onClick={onEnterSandbox}
              className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>ডেমো প্রিভিউ দেখুন</span>
            </button>
          </div>
        </div>

        {/* Right Login Form Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 flex flex-col justify-center">
          <div className="mb-5 sm:mb-6">
            <h2 className="text-lg font-semibold text-slate-900">সিস্টেমে প্রবেশ করুন</h2>
            <p className="text-xs text-slate-500 mt-1">
              আপনার মোবাইল আইডি ও পাসওয়ার্ড অথবা অনুমোদিত Google অ্যাকাউন্ট ব্যবহার করুন
            </p>
          </div>

          {/* Segmented Login Switch - stacks cleanly below 420px and prevents text overlap */}
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('mobile');
                setError('');
              }}
              className={`min-h-[44px] w-full min-w-0 py-2 px-3 text-xs font-medium rounded-lg transition-colors flex items-center justify-center text-center leading-tight cursor-pointer ${
                mode === 'mobile'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="truncate">মোবাইল ও পাসওয়ার্ড</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('google');
                setError('');
              }}
              className={`min-h-[44px] w-full min-w-0 py-2 px-3 text-xs font-medium rounded-lg transition-colors flex items-center justify-center text-center leading-tight cursor-pointer ${
                mode === 'google'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="truncate">Google লগইন (অ্যাডমিন)</span>
            </button>
          </div>

          {error && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 leading-relaxed">
              {error}
            </div>
          )}

          {mode === 'mobile' ? (
            <form onSubmit={handleMobileLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  মোবাইল নম্বর (ইউনিক ইউজার আইডি)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="tel"
                    autoComplete="username"
                    value={mobileInput}
                    onChange={(e) => setMobileInput(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm font-mono-num text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  অ্যাডমিন নির্ধারিত পাসওয়ার্ড
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="পাসওয়ার্ড লিখুন"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-9 pr-11 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] rounded-lg bg-teal-700 py-2.5 px-4 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? 'যাচাই করা হচ্ছে...' : 'লগইন করুন'}
              </button>

              <p className="text-xs text-slate-500 text-center pt-2">
                অঞ্চল অ্যাডমিন বা জেলা প্রতিনিধির পাসওয়ার্ড পেতে আপনার আঞ্চলিক অ্যাডমিনের সাথে যোগাযোগ করুন।
              </p>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 leading-relaxed">
                সুপার অ্যাডমিন ও Google-অনুমোদিত আঞ্চলিক অ্যাডমিনরা নিচের বাটনে ক্লিক করে সরাসরি নিরাপদভাবে লগইন করতে পারবেন।
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white py-2.5 px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-teal-700" />
                <span>{loading ? 'অপেক্ষা করুন...' : 'Google অ্যাকাউন্ট দিয়ে লগইন করুন'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <DeveloperFooter compact className="mt-6 sm:mt-8 rounded-2xl border border-slate-200 max-w-5xl w-full mx-auto" />
    </div>
  );
};
