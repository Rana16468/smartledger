/**
 * RTK Query / backend error থেকে ইউজারকে দেখানোর মতো মেসেজ বের করে।
 * সব মডাল ও পেজে একই জায়গা থেকে error handling হবে।
 */
export const getApiErrorMessage = (
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string => {
  const e = err as any;

  // backend থেকে আসা সাধারণ মেসেজ
  if (typeof e?.data?.message === "string" && e.data.message) {
    return e.data.message;
  }

  // validation error (errorSources: [{ path, message }])
  const firstSource = e?.data?.errorSources?.[0];
  if (typeof firstSource?.message === "string" && firstSource.message) {
    return firstSource.message;
  }

  // ইন্টারনেট/সার্ভার বন্ধ
  if (e?.status === "FETCH_ERROR") {
    return "Network error. Please check your internet connection.";
  }
  if (e?.status === "TIMEOUT_ERROR") {
    return "The request timed out. Please try again.";
  }
  if (e?.status === 401) return "Your session has expired. Please sign in again.";
  if (e?.status === 403) return "You don't have permission to do this.";
  if (e?.status === 404) return "Supplier not found. It may have been deleted.";

  return fallback;
};