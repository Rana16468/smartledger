import { baseApi } from "../api/baseApi";

export const paymentApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({

        getLatestPaymentStatus: builder.query({
            query: () => ({
                url: "/payment/latest-payment-status",
                method: "GET",
            }),
            providesTags: ["payment"],
        }),
        paymentRecorded: builder.mutation({
            query: (data) => ({
                url: `/payment/payment-recorded`,
                method: "POST",
                body: data
            }),
            invalidatesTags: ["payment"]
        })

    }),
});

export const { useGetLatestPaymentStatusQuery, usePaymentRecordedMutation } = paymentApi;