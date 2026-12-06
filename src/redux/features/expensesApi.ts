import { baseApi } from "../api/baseApi";


export const expensesApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        recordedExpenses: builder.mutation({
            query: (userInfo) => ({
                url: "/expenses/recorded-expenses",
                method: "POST",
                body: userInfo,
            }),
            invalidatesTags: ["expenses"],
        }),
        getExpenses: builder.query({
            query: (params) => ({
                url: `/expenses/get-expenses`,
                method: "GET",
                params
            }),
            providesTags: ['expenses']
        }),
        getSpecificExpenses: builder.query({
            query: (id) => ({
                url: `/expenses/find-by-expenseId/${id}`,
                method: 'GET'
            }),
            providesTags: ['expenses']
        }),
        updateExpenses: builder.mutation({
            query: ({ id, data }) => ({
                url: `/expenses/update-expense/${id}`,
                method: "PATCH",
                body: data


            }),
            invalidatesTags: ['expenses']

        }),
        deleteExpenses: builder.mutation({
            query: (id) => ({
                url: `/expenses/delete-expense/${id}`,
                method: 'DELETE'
            }),
            invalidatesTags: ['expenses']
        })



    }),
});

export const { useRecordedExpensesMutation,
    useGetExpensesQuery,
    useGetSpecificExpensesQuery,
    useUpdateExpensesMutation,
    useDeleteExpensesMutation
} = expensesApi;