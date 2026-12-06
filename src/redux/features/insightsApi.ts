import { baseApi } from "../api/baseApi";


interface DateParams {
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
}
interface PageParams {
  page?: number;
  limit?: number;
}

export const insightsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getInsightsOverview: builder.query({
      query: (params?: DateParams & PageParams) => ({
        url: "/insights/overview",
        method: "GET",
        params,
      }),
    }),
    getStockRunway: builder.query({
      query: (
        params?: DateParams &
          PageParams & {
            supplierId?: string;
            status?: "OUT_OF_STOCK" | "CRITICAL" | "LOW" | "SLOW" | "HEALTHY";
            includeSoldOut?: boolean;
          },
      ) => ({ url: "/insights/stock-runway", method: "GET", params }),
    }),
    getDueRadar: builder.query({
      query: (params?: DateParams & PageParams & { minAgeDays?: number }) => ({
        url: "/insights/due-radar",
        method: "GET",
        params,
      }),
    }),
    getCashPulse: builder.query({
      query: (params?: DateParams & PageParams) => ({
        url: "/insights/cash-pulse",
        method: "GET",
        params,
      }),
    }),
    getAutoTarget: builder.query({
      query: (params?: DateParams) => ({
        url: "/insights/auto-target",
        method: "GET",
        params,
      }),
    }),
  }),
});

export const {
  useGetInsightsOverviewQuery,
  useGetStockRunwayQuery,
  useGetDueRadarQuery,
  useGetCashPulseQuery,
  useGetAutoTargetQuery,
} = insightsApi;