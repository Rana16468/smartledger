import React, { type ErrorInfo, type ReactNode } from "react";
import { Button } from "antd";
import i18n from "../../i18n";

interface AppErrorBoundaryProps {
  children: ReactNode;
  resetKey: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export default class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("UNHANDLED_ROUTE_RENDER_ERROR", error, errorInfo);
  }

  componentDidUpdate(previousProps: AppErrorBoundaryProps) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          className="mx-auto my-8 max-w-xl rounded-xl border border-slate-200 bg-white p-5 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {i18n.t("Something went wrong")}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {i18n.t(
              "We couldn't load this page. Try again, or return to the dashboard.",
            )}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button type="primary" onClick={() => this.setState({ hasError: false })}>
              {i18n.t("Try again")}
            </Button>
            <Button href="/">{i18n.t("Back to dashboard")}</Button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
