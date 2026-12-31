import { lazy } from "react";
import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";
import { jwtDecode, JwtPayload } from "jwt-decode";
import App from "../App";
import AppLayout from "../layouts/AppLayout";
import PrivateRoute from "./PrivateRoute";
import { SubscriptionGuard } from "./SubscriptionGuard";
import { getToken } from "../components/utils/LocalStore";

const Analysis = lazy(() => import("../pages/Analysis"));
const Dashboard = lazy(() => import("../pages/Dashboard"));
const Intelligence = lazy(() => import("../pages/Intelligence"));
const Ledger = lazy(() => import("../pages/Ledger"));
const Login = lazy(() => import("../pages/Login"));
const Reports = lazy(() => import("../pages/Reports"));
const Settings = lazy(() => import("../pages/Settings"));
const BudgetPage = lazy(() => import("../pages/modules/Budget/BudgetPage"));
const CashBankAccountPage = lazy(
  () => import("../pages/modules/CashBankAccount/CashBankAccountPage"),
);
const ChartOfAccountsPage = lazy(
  () => import("../pages/modules/ChartOfAccounts/ChartOfAccountsPage"),
);
const CustomerPage = lazy(
  () => import("../pages/modules/Customer/CustomerPage"),
);
const ExpensePage = lazy(() => import("../pages/modules/Expense/ExpensePage"));
const DailyExpensesPage = lazy(
  () => import("../pages/modules/Expense/DailyExpensesPage"),
);
const InvoicePage = lazy(() => import("../pages/modules/Invoice/InvoicePage"));
const JournalEntryPage = lazy(
  () => import("../pages/modules/JournalEntry/JournalEntryPage"),
);
const PersonalTransactionPage = lazy(
  () => import("../pages/modules/PersonalTransaction/PersonalTransactionPage"),
);
const ProductPage = lazy(
  () => import("../pages/modules/Product/ProductPage"),
);
const SupplierProducts = lazy(
  () => import("../pages/modules/Product/Product"),
);
const PurchasePage = lazy(
  () => import("../pages/modules/Purchase/PurchasePage"),
);
const StockMovementPage = lazy(
  () => import("../pages/modules/StockMovement/StockMovementPage"),
);
const SupplierPage = lazy(
  () => import("../pages/modules/Supplier/SupplierPage"),
);
const TransferPage = lazy(
  () => import("../pages/modules/Transfer/TransferPage"),
);
const ProductInsights = lazy(
  () => import("../pages/modules/Advisory/ProductInsights"),
);
const Subscription = lazy(() => import("../pages/Subscription"));
const SpecificProductAnalysis = lazy(
  () => import("../pages/modules/Product/SpecificProductAnalysis"),
);

// অলরেডি ভ্যালিড টোকেন থাকলে লগইন পেজে ঢুকতে না দিয়ে আগের পেজে বা ড্যাশবোর্ডে পাঠাবে
function PublicOnly() {
  const location = useLocation();
  const tokenKey = import.meta.env.VITE_TOKEN_NAME as string;
  const token = getToken(tokenKey);

  let hasValidToken = false;
  if (token) {
    try {
      const decoded = jwtDecode<JwtPayload>(token);
      if (decoded.exp && decoded.exp * 1000 > Date.now()) {
        hasValidToken = true;
      }
    } catch {
      hasValidToken = false;
    }
  }

  const from = (
    location.state as {
      from?: { pathname?: string; search?: string; hash?: string };
    }
  )?.from;

  const redirectPath = from?.pathname
    ? `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
    : "/";

  return hasValidToken ? <Navigate to={redirectPath} replace /> : <Login />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      {
        path: "login",
        element: <PublicOnly />,
      },

      {
        element: <PrivateRoute />,
        children: [
          {
            element: <AppLayout />,
            children: [
              {
                path: "subscription",
                element: <Subscription />,
              },
              {
                element: <SubscriptionGuard />,
                children: [
                  {
                    index: true,
                    element: <Dashboard />,
                  },
                  { path: "m/invoices", element: <InvoicePage /> },
                  { path: "m/customers", element: <CustomerPage /> },
                  { path: "m/purchases", element: <PurchasePage /> },
                  { path: "m/suppliers", element: <SupplierPage /> },
                  { path: "m/expenses", element: <ExpensePage /> },
                  { path: "m/daily-expenses", element: <DailyExpensesPage /> },
                  { path: "m/products", element: <ProductPage /> },
                  {
                    path: "m/supplier-products",
                    element: <SupplierProducts />,
                  },
                  { path: "m/movements", element: <StockMovementPage /> },
                  { path: "m/accounts", element: <CashBankAccountPage /> },
                  { path: "m/transfers", element: <TransferPage /> },
                  { path: "m/personal", element: <PersonalTransactionPage /> },
                  { path: "m/budgets", element: <BudgetPage /> },
                  { path: "m/coa", element: <ChartOfAccountsPage /> },
                  { path: "m/journal", element: <JournalEntryPage /> },
                  { path: "ledger", element: <Ledger /> },
                  { path: "reports", element: <Reports /> },
                  { path: "settings", element: <Settings /> },
                  { path: "analysis", element: <Analysis /> },
                  { path: "intelligence", element: <Intelligence /> },
                  { path: "product-insights", element: <ProductInsights /> },
                  {
                    path: "product-analysis/:productId",
                    element: <SpecificProductAnalysis />,
                  },

                  {
                    path: "*",
                    element: (
                      <div className="card text-center">Page not found.</div>
                    ),
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);
