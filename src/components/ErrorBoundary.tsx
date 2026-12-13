import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'অপ্রত্যাশিত ত্রুটি ঘটেছে' };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'সিস্টেমে একটি অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে পেজটি রিলোড করুন।';
      if (this.state.errorMessage.includes('insufficient permissions') || this.state.errorMessage.includes('PERMISSION_DENIED')) {
        friendly = 'আপনার এই তথ্য দেখার বা পরিবর্তন করার অনুমতি নেই। অনুগ্রহ করে আপনার অঞ্চল/অফিস অ্যাডমিনের সাথে যোগাযোগ করুন।';
      } else if (this.state.errorMessage.includes('Quota exceeded')) {
        friendly = 'দৈনিক সার্ভার ব্যবহারের সীমা অতিক্রম হয়েছে। আগামীকাল পুনরায় সচল হবে।';
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-2">ত্রুটি শনাক্ত হয়েছে</h2>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>পুনরায় লোড করুন</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
