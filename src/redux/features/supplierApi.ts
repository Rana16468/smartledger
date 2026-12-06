import { baseApi } from "../api/baseApi";





export const supplierApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        recordedSuppliers: builder.mutation({
            query: (userInfo) => ({
                url: "/supplier/recorded-suppliers",
                method: "POST",
                body: userInfo,
            }),
            invalidatesTags: ["supplier"],
        }),

        getSupplier: builder.query({
            query: (params) => ({
                url: "/supplier/get-suppliers",
                method: "GET",
                params
            }),
            providesTags: ["supplier"]
        }),

        getSpecificSupplier: builder.query({
            query: (id) => ({
                url: `/supplier/find-by-supplierId/${id}`,
                method: "GET"
            }),
            providesTags: ["supplier"]
        }),

        updateSupplier: builder.mutation({
            query: ({ id, ...userInfo }) => ({
                url: `/supplier/update-supplier/${id}`,
                method: "PATCH",
                body: userInfo
            }),
            invalidatesTags: ["supplier"]
        }),

        deleteSupplier: builder.mutation({
            query: (id) => ({
                url: `/supplier/delete-supplier/${id}`,
                method: "DELETE"
            }),
            invalidatesTags: ["supplier"]
        }),
        dashboard: builder.query({
            query: (params) => ({
                url: "/supplier/dashboard",
                method: "GET",
                params
            }),
            providesTags: ['supplier']
        }),
        calculateAccount:builder.query({
            query:(supplierId)=>({
                url:`/supplier/calculate-account/${supplierId}`,
                method:"GET"
            }),
             providesTags: ['supplier']
        })


    }),
});

export const { useRecordedSuppliersMutation,
    useGetSupplierQuery,
    useUpdateSupplierMutation,
    useGetSpecificSupplierQuery,
    useDeleteSupplierMutation,
    useDashboardQuery,
    useCalculateAccountQuery
} = supplierApi;