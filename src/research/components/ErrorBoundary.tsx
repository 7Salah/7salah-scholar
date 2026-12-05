import React from "react";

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
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Unexpected application error."
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[7Salah ErrorBoundary]", error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const isAr =
        typeof document !== "undefined" && document.documentElement.lang === "ar";
      return (
        <div
          dir={isAr ? "rtl" : "ltr"}
          className="min-h-dvh flex items-center justify-center bg-[#F5F6FB] text-[#050A2E] p-4"
        >
          <div className="max-w-md w-full rounded-2xl border border-[#E4E7F1] bg-white p-6 space-y-3 text-center shadow-lg">
            <h2 className="text-lg font-extrabold text-[#050A2E]">
              {isAr ? "حدث خطأ غير متوقع" : "Something went wrong"}
            </h2>
            <p className="text-xs text-[#4D5B7C]">
              {isAr
                ? "نعتذر عن هذا الخلل. يمكنك إعادة تحميل الصفحة للمتابعة."
                : "We ran into an unexpected display error. Please reload the page to continue."}
            </p>
            {this.state.message && (
              <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] rounded-lg px-3 py-2 break-words" dir="ltr">
                {this.state.message}
              </p>
            )}
            <div className="pt-1 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#D4AE74] hover:bg-[#C99A5B] text-[#050A2E] text-xs font-bold cursor-pointer"
              >
                {isAr ? "إعادة تحميل" : "Reload"}
              </button>
              <a
                href="/"
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E4E7F1] text-[#050A2E] text-xs font-semibold inline-flex items-center"
              >
                {isAr ? "الرئيسية" : "Home"}
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
