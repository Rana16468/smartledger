import { baseApi } from "../api/baseApi";
import type { User } from "../slices/authSlice";

type ApiEnvelope<T> = {
    success: boolean;
    message?: string;
    data: T;
};

export const authApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        createAccount: builder.mutation({
            query: (userInfo) => ({
                url: "/user/create-user",
                method: "POST",
                body: userInfo,
                credentials: "include"

            }),
            invalidatesTags: ["users"],
        }),
        myProfile: builder.query<ApiEnvelope<User>, void>({
            query: () => ({
                url: "/user/my-profile",
                method: "GET",
            }),
            providesTags: ["users"],
        }),
        avater: builder.query<ApiEnvelope<User>, void>({
            query: () => ({
                url: "/user/avater",
                method: "GET",
            }),
            providesTags: ["users"],

        }),
        getMyProfile: builder.query<ApiEnvelope<User>, void>({
            query: () => ({
                url: "/auth/profile",
                method: "GET",
            }),
            providesTags: ["users"],


        }),
        updateBuisnessProfile: builder.mutation({
            query: (data) => ({
                url: "/user/update-business-profle",
                method: "PATCH",
                body: data
            }),
            invalidatesTags: ['users']
        }),
        getBusinessProfile: builder.query({
            query:()=>({
                url:'/user/my-business-profile',
                mrthod:"GET"
            })
        })

    }),
});

export const { useCreateAccountMutation, useMyProfileQuery,
    useAvaterQuery, useGetMyProfileQuery, useUpdateBuisnessProfileMutation,
useGetBusinessProfileQuery } = authApi;