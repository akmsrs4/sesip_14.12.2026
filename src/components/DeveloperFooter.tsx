import React from 'react';
import { Facebook, MessageCircle, MessageSquare, PhoneCall } from 'lucide-react';

const WHATSAPP_PREFILL_TEXT = 'আসসালামু আলাইকুম, আপনার সেবা সম্পর্কে বিস্তারিত জানতে চাই।';
const WHATSAPP_URL = `https://wa.me/8801717850780?text=${encodeURIComponent(WHATSAPP_PREFILL_TEXT)}`;
const FACEBOOK_URL = 'https://www.facebook.com/akmsrs';
const MESSENGER_URL = 'https://m.me/akmsrs';

interface DeveloperFooterProps {
  compact?: boolean;
  className?: string;
}

export const DeveloperFooter: React.FC<DeveloperFooterProps> = ({
  compact = false,
  className = '',
}) => {
  return (
    <footer
      className={`no-print border-t border-slate-200 bg-white/95 text-slate-600 ${
        compact ? 'py-3.5 px-3 sm:px-4' : 'py-5 px-3 sm:px-6'
      } ${className}`}
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3.5 sm:gap-4">
        <div className="text-center md:text-left space-y-0.5">
          <p className="text-[11px] font-medium text-teal-800">কারিগরি সহযোগিতায়</p>
          <p className="text-xs sm:text-sm font-bold text-slate-900">
            Developed by A K M Saidur Rahman
          </p>
          <p className="text-[11px] text-slate-500">
            Assistant Programmer, DSHE, Rangpur Zone
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
            title="হোয়াটসঅ্যাপ সাপোর্ট (রেডিমেড মেসেজসহ)"
          >
            <PhoneCall className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>হটলাইন / হোয়াটসঅ্যাপ:</span>
            <span className="font-mono-num font-semibold">01717850780</span>
          </a>

          <a
            href={FACEBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 transition-colors"
          >
            <Facebook className="w-3.5 h-3.5 text-blue-700 shrink-0" />
            <span>Facebook</span>
          </a>

          <a
            href={MESSENGER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-100 transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
            <span>Messenger</span>
          </a>

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 min-h-[38px] rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>সরাসরি চ্যাট</span>
          </a>
        </div>

        <div className="text-center md:text-right text-[11px] text-slate-500 space-y-0.5">
          <p className="font-medium text-slate-700">
            © 2026 NextBD All Rights Reserved.
          </p>
          <p className="text-[10px] text-slate-400">
            সেসিপ (SESIP) জনবল কল্যাণ সমিতি · পোর্টাল
          </p>
        </div>
      </div>
    </footer>
  );
};
