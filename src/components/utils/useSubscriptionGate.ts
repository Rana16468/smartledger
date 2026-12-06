
import { useEffect, useState } from "react";
import { useAppSelector } from "../../redux/hooks";
import { useMySubscriptionStatusQuery } from "../../redux/features/subscriptionUserApi";

const MAX_TIMEOUT = 2_147_000_000;

export const SUBSCRIPTION_RETURN_PATH_KEY = "subscriptionReturnPath";

export const useSubscriptionState = () => {
    const identity = useAppSelector(
        (state) => state.auth.user?.id ?? state.auth.token,
    );
    const { data, isLoading, isError, refetch } =
        useMySubscriptionStatusQuery(identity ?? "", {
            skip: !identity,
            pollingInterval: 60 * 1000,
            refetchOnFocus: true,
            refetchOnReconnect: true,
        });
    // console.log(data)
    const [now, setNow] = useState(() => Date.now());

    const sub = data?.data;
    const hasSubscription = Boolean(sub?.hasSubscription);
    const plan = sub?.plan ?? null;
    const endOn = sub?.endOn ?? null;
    const expiryTime = endOn ? new Date(endOn).getTime() : Number.NaN;

    useEffect(() => {
        if (!Number.isFinite(expiryTime) || expiryTime <= now) return;

        const timeout = window.setTimeout(
            () => {
                setNow(Date.now());
                void refetch();
            },
            Math.min(expiryTime - now, MAX_TIMEOUT),
        );

        return () => window.clearTimeout(timeout);
    }, [expiryTime, now, refetch]);

    const isActive =
        hasSubscription && Number.isFinite(expiryTime) && now < expiryTime;
    const isFreeTrial = isActive && plan === "free";
    const isPaid = isActive && plan === "paid";



    return {
        loading: isLoading,
        isError,
        hasStatus: data !== undefined,
        isActive,
        isFreeTrial,
        isPaid,
        isExpiredOrNone: !isActive,
        plan,
        startOn: sub?.startOn ?? null,
        endOn,
        refreshSubscription: refetch,
    };
};