// SubscriptionGuard.tsx
import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useSubscriptionState } from "../components/utils/useSubscriptionGate";

interface SubscriptionGuardProps {
  children?: React.ReactNode;
}

export const SubscriptionGuard: React.FC<SubscriptionGuardProps> = ({
  children,
}) => {
  const {
    loading,
    isError,
    hasStatus,
    isActive,
    plan,
    refreshSubscription,
  } = useSubscriptionState();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        Loading subscription…
      </div>
    );
  }

  if (isError && !hasStatus) {
    return (
      <div className="p-5 border rounded-lg">
        <h3>সাবস্ক্রিপশনের তথ্য লোড করা যায়নি</h3>
        <p>অনুগ্রহ করে সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।</p>
        <button type="button" onClick={() => void refreshSubscription()}>
          আবার চেষ্টা করুন
        </button>
      </div>
    );
  }

  if (!isActive) {
    return (
      <Navigate
        to="/subscription"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
          expired: Boolean(plan),
        }}
      />
    );
  }

  return children ? <>{children}</> : <Outlet />;
};
