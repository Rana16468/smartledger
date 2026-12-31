import React from "react";
import { Button } from "antd";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";

export interface TErrorSource {
  path: string | number;
  message: string;
}

interface ErrorProps {
  error?: unknown;
  onRetry?: () => void;
  retrying?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getErrorSources(...values: unknown[]): TErrorSource[] {
  return values.flatMap((value): TErrorSource[] => {
    if (!Array.isArray(value)) return [];
    return value.flatMap((source): TErrorSource[] => {
      if (!isRecord(source) || typeof source.message !== "string") return [];
      const rawPath = source.path ?? source.field ?? source.property;
      if (
        typeof rawPath !== "string" &&
        typeof rawPath !== "number" &&
        !Array.isArray(rawPath)
      ) {
        return [{ path: "", message: source.message }];
      }
      const path = Array.isArray(rawPath)
        ? rawPath.filter((part) => typeof part === "string" || typeof part === "number").join(".")
        : rawPath;
      return [{ path, message: source.message }];
    });
  });
}

function getStatusCode(...values: unknown[]): number | undefined {
  for (const value of values) {
    if (typeof value === "number" && Number.isInteger(value)) return value;
    if (typeof value === "string" && /^\d{3}$/.test(value)) {
      return Number(value);
    }
  }
  return undefined;
}

function getStatusMessage(
  status: number | undefined,
  kind: string | undefined,
  t: TFunction,
): string {
  if (kind === "FETCH_ERROR" || kind === "TIMEOUT_ERROR") {
    return kind === "TIMEOUT_ERROR"
      ? t("The request timed out. Please try again.")
      : t("Unable to connect to the server. Check your connection and try again.");
  }
  if (kind === "PARSING_ERROR") {
    return t("The server returned an invalid response. Please try again later.");
  }
  if (status === 401) return t("Your session has expired. Please sign in again.");
  if (status === 403) return t("You do not have permission to perform this action.");
  if (status === 404) return t("The requested information could not be found.");
  if (status === 409) return t("This request conflicts with existing information.");
  if (status === 422) return t("Some of the submitted information is invalid.");
  if (status === 429) return t("Too many requests. Please wait a moment and try again.");
  if (status !== undefined && status >= 500) {
    return t("The server encountered a problem. Please try again later.");
  }
  return t("An unexpected error occurred. Please try again.");
}

function normalizeError(error: unknown, t: TFunction): {
  message: string;
  statusCode?: number;
  errorSources: TErrorSource[];
} {
  if (error instanceof Error) {
    return {
      message: error.message || t("An unexpected error occurred. Please try again."),
      errorSources: [],
    };
  }
  if (typeof error === "string") {
    return { message: error, errorSources: [] };
  }

  const outer = isRecord(error) ? error : undefined;
  const data = outer && isRecord(outer.data) ? outer.data : undefined;
  const nestedError =
    data && isRecord(data.err)
      ? data.err
      : outer && isRecord(outer.err)
        ? outer.err
        : undefined;
  const statusCode = getStatusCode(
    nestedError?.statusCode,
    data?.statusCode,
    outer?.originalStatus,
    outer?.status,
  );
  const kind = typeof outer?.status === "string" ? outer.status : undefined;
  const errorSources = getErrorSources(
    data?.errorSources,
    data?.errors,
    nestedError?.errorSources,
    nestedError?.errors,
    outer?.errorSources,
    outer?.errors,
  );
  const message =
    (typeof data?.message === "string" && data.message.trim()) ||
    (typeof data?.error === "string" && data.error.trim()) ||
    (typeof nestedError?.message === "string" && nestedError.message.trim()) ||
    (typeof outer?.message === "string" && outer.message.trim()) ||
    (typeof outer?.error === "string" && !kind && outer.error.trim()) ||
    getStatusMessage(statusCode, kind, t);

  return {
    message,
    statusCode,
    errorSources,
  };
}

const ErrorPage: React.FC<ErrorProps> = ({ error, onRetry, retrying = false }) => {
  const { t } = useTranslation();
  if (error === undefined || error === null) return null;

  const { message, errorSources, statusCode } = normalizeError(error, t);

  return (
    <div
      className="mx-auto my-6 max-w-3xl rounded-xl border border-rose-200 bg-rose-50 p-6 text-slate-800 shadow-md dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-slate-200"
      role="alert"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          {statusCode !== undefined && (
            <span className="rounded bg-rose-600 px-2.5 py-1 text-sm font-bold text-white">
              {statusCode}
            </span>
          )}
          <div>
            <h2 className="m-0 text-lg font-semibold text-rose-800 dark:text-rose-200">
              {message}
            </h2>
            {errorSources.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-rose-800 dark:text-rose-200">
                {errorSources.map((source, index) => (
                  <li
                    key={`${source.path}-${source.message}-${index}`}
                    className="text-sm"
                  >
                    {source.path && <strong>{source.path}: </strong>}
                    <span>{source.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {onRetry && (
          <Button danger onClick={onRetry} loading={retrying}>
            {t("Try again")}
          </Button>
        )}
      </div>
    </div>
  );
};

export default ErrorPage;