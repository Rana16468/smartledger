// subscriptionUserApi.ts
import { baseApi } from "../api/baseApi";

export type TPlanType = "free" | "paid" | null;

export interface IMySubscriptionStatusData {
    hasSubscription: boolean;
    plan: TPlanType;
    startOn: string | null;
    endOn: string | null;
}

export interface IMySubscriptionStatusResponse {
    success: boolean;
    message: string;
    data: IMySubscriptionStatusData;
}

export const subscriptionUserApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        mySubscriptionStatus: builder.query({
            query: () => ({
                url: "/subscription_user/my-status",
                method: "GET",
                credentials: "include",
            }),
            keepUnusedDataFor: 900, // ১৫ মিনিট
            providesTags: ["subscriptionUser"],
        }),
    }),
});

export const { useMySubscriptionStatusQuery } = subscriptionUserApi;