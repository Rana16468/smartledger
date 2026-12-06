
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { TOKEN_NAME } from "../../components/utils/LocalStore";
import { API_BASE_URL } from "../../lib/api";

const baseQuery = fetchBaseQuery({
    baseUrl: API_BASE_URL,
    credentials: "include",
    prepareHeaders: (headers) => {
        let token: string | null = null;
        if (typeof window !== "undefined") {
            try {
                token = localStorage.getItem(TOKEN_NAME);
            } catch (error) {
                console.error("Could not read the access token for the API request:", error);
            }
        }

        if (token) {
            headers.set("Authorization", `Bearer ${token}`);
        }

        return headers;
    },
});

export const baseApi = createApi({
    reducerPath: "baseApi",
    baseQuery,
    tagTypes: ["users", "supplier","payment", "transaction", "product", "invoices",'expenses', 'subscriptionUser'],
    endpoints: () => ({}),
});