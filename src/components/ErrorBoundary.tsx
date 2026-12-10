import React from 'react';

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
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  handleReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-[100dvh] w-full max-w-[100vw] overflow-x-hidden flex items-center justify-center p-6"
          style={{
            backgroundColor: '#05130f',
            color: '#f8fafc',
          }}
        >
          <div
            className="max-w-md w-full rounded-3xl p-6 border text-center space-y-4"
            style={{
              backgroundColor: 'rgba(11, 34, 27, 0.92)',
              borderColor: 'rgba(16, 185, 129, 0.35)',
            }}
          >
            <h1 className="text-lg font-bold">حدث خطأ غير متوقع في عرض التطبيق</h1>
            <p className="text-xs opacity-75 break-words" dir="ltr">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: '#10b981',
                color: '#05130f',
              }}
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
