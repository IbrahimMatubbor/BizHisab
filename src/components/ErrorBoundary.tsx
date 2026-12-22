import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let displayMessage = 'অ্যাপটি চালাতে সাময়িক সমস্যা হয়েছে।';
    try {
      const parsed = JSON.parse(error.message);
      if (typeof parsed?.error === 'string') {
        if (parsed.error.includes('Quota exceeded')) {
          displayMessage = 'আজকের ডাটাবেজ ব্যবহারের সীমা শেষ হয়েছে। আগামীকাল আবার চেষ্টা করুন।';
        } else if (parsed.error.includes('Missing or insufficient permissions')) {
          displayMessage = 'ডাটাবেজ অনুমতির সমস্যা দেখা দিয়েছে। অনুগ্রহ করে আবার লগইন করুন।';
        }
      }
    } catch {
      // Keep default Bengali error copy.
    }
    return { hasError: true, message: displayMessage };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 mb-2">একটি সমস্যা হয়েছে</h1>
            <p className="text-sm text-slate-600 mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              আবার চালু করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
