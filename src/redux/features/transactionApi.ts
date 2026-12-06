import { baseApi } from "../api/baseApi";




export const transactionApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        recordedTransaction: builder.mutation({
            query: (userInfo) => ({
                url: "/transaction/recorded-transactions",
                method: "POST",
                body: userInfo,
            }),
            invalidatesTags: ["transaction"],
        }),
        getTransaction: builder.query({
            query: (params) => ({
                url: "/transaction/get-transactions",
                method: "GET",
                params
            }),
            providesTags: ['transaction']
        }),
        getSpecificTransaction: builder.query({
            query: (id) => ({
                url: `/transaction/find-by-transactionId/${id}`,
                method: "GET",
            }),
            providesTags: ['transaction']
        }),
        updateTransaction: builder.mutation({
            query: ({ id, data }) => ({
                url: `transaction/update-transaction/${id}`,
                method: "PATCH",
                body: data
            }),
            invalidatesTags: ["transaction"]
        }),
        deleteTransaction: builder.mutation({
            query: (id) => ({
                url: `/transaction/delete-transaction/${id}`,
                method: "DELETE"
            }),
            invalidatesTags: ["transaction"]
        }),
        myInvoicesReport: builder.query({
            query: (params) => ({
                url: "/transaction/invoices-report",
                method: "GET",
                params
            }),
            providesTags: ["transaction"]
        }),
        myFinancialReport: builder.query({
            query: (params) => ({
                url: `/transaction/financial-report`,
                method: "GET",
                params
            })
        })


    }),
});

export const { useRecordedTransactionMutation,
    useGetTransactionQuery,
    useGetSpecificTransactionQuery,
    useUpdateTransactionMutation,
    useDeleteTransactionMutation,
    useMyInvoicesReportQuery,
    useMyFinancialReportQuery
} = transactionApi;