import React from 'react';
import { formatFriendlyFirebaseError } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedMessage = error.message;
    try {
      const json = JSON.parse(error.message);
      if (json && typeof json.error === 'string') {
        parsedMessage = json.error;
      }
    } catch {
      // keep raw message
    }
    return {
      hasError: true,
      message: formatFriendlyFirebaseError(new Error(parsedMessage)),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('AabRabt ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAF9] text-[#191C1C] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#C62828] rounded-2xl p-6 flex flex-col gap-4 text-center">
            <h1 className="text-xl font-bold text-[#8E0000]">
              App mein masla aa gaya
            </h1>
            <p className="text-sm text-[#3F4849] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-xl bg-[#004549] text-white text-sm font-semibold hover:bg-[#0F5E63] cursor-pointer"
            >
              Dobara load karein
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
