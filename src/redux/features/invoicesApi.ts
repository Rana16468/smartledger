import { baseApi } from "../api/baseApi";

export const invoicesApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        recordedInvoices: builder.mutation({
            query: (userInfo) => ({
                url: "/invoices/recorded-invoices",
                method: "POST",
                body: userInfo,
            }),
            invalidatesTags: ["invoices"],
        }),

        getMyInvoices: builder.query({
            query: (params) => ({
                url: "/invoices/find-my-invoices",
                method: "GET",
                params
            }),
            providesTags: ["invoices"]
        }),
        getSpecificInvoices: builder.query({
            query: (id) => ({
                url: `/invoices/find-by-specific-invoices/${id}`,
                method: "GET"
            }),
            providesTags: ["invoices"]
        }),
        updateInvoices: builder.mutation({
            query: ({ id, data }) => ({
                url: `/invoices/update-invoices/${id}`,
                method: "PATCH",
                body: data
            }),
            invalidatesTags: ["invoices"]


        }),
        deleteInvoices: builder.mutation({
            query: (id) => ({
                url: `/invoices/delete-invoices/${id}`,
                method: "DELETE"
            }),
            invalidatesTags: ["invoices"]
        }),
        getMyAllCustomers : builder.query({
            query:(params)=>({
                url:"/invoices/find-my-all-customer",
                method:"GET",
                params
            }),
            providesTags:["invoices"]
        })


    }),
});

export const { useRecordedInvoicesMutation,
    useGetMyInvoicesQuery,
    useGetSpecificInvoicesQuery,
    useUpdateInvoicesMutation,
    useDeleteInvoicesMutation,
    useGetMyAllCustomersQuery
} = invoicesApi;