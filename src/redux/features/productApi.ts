import { baseApi } from "../api/baseApi";


export const productApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        recordedProduct: builder.mutation({
            query: (userInfo) => ({
                url: "/product/recorded-products",
                method: "POST",
                body: userInfo,
            }),
            invalidatesTags: ["product"],
        }),

        getProduct: builder.query({
            query: (params) => ({
                url: "/product/get-products",
                method: "GET",
                params
            }),
            providesTags: ["product"]
        }),
        getSpecifcProductId: builder.query({
            query: (id) => ({
                url: `/product/find-by-productId/${id}`,
                method: "GET"
            }),
            providesTags: ["product"]
        }),
        updateProduct: builder.mutation({
            query: ({ id, ...userInfo }) => ({
                url: `/product/update-product/${id}`,
                method: "PATCH",
                body: userInfo
            }),
            invalidatesTags: ["product"]
        }),

        deleteProduct: builder.mutation({
            query: (id) => ({
                url: `/product/delete-product/${id}`,
                method: "DELETE"
            }),
            invalidatesTags: ["product"]
        }),

        getMyProductList: builder.query({
            query: (params) => ({
                url: "/product/all-product-list",
                method: 'GET',
                params
            }),
            providesTags: ["product"]

        }),
        getWiningProduct: builder.query({
            query: (params) => ({
                url: '/product/wining-product',
                method: 'GET',
                params
            })
        }),
        getSpecificProductAnalysis: builder.query({
            query: ({ productId, params }) => ({
                url: `/product/specific-product-analysis/${productId}`,
                method: 'GET',
                params
            }),
            providesTags: ["product"]
        }),

    }),
});

export const {
    useRecordedProductMutation,
    useGetProductQuery,
    useGetSpecifcProductIdQuery,
    useUpdateProductMutation,
    useDeleteProductMutation,
    useGetMyProductListQuery,
    useGetWiningProductQuery,
    useGetSpecificProductAnalysisQuery
} = productApi;