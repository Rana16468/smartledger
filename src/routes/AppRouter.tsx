import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";
import { jwtDecode, JwtPayload } from "jwt-decode";
import App from "../App";
import AppLayout from "../layouts/AppLayout";
import Analysis from "../pages/Analysis";
import Dashboard from "../pages/Dashboard";
import Intelligence from "../pages/Intelligence";
import Ledger from "../pages/Ledger";
import Login from "../pages/Login";
import Reports from "../pages/Reports";
import Settings from "../pages/Settings";
import BudgetPage from "../pages/modules/Budget/BudgetPage";
import CashBankAccountPage from "../pages/modules/CashBankAccount/CashBankAccountPage";
import ChartOfAccountsPage from "../pages/modules/ChartOfAccounts/ChartOfAccountsPage";
import CustomerPage from "../pages/modules/Customer/CustomerPage";
import ExpensePage from "../pages/modules/Expense/ExpensePage";
import DailyExpensesPage from "../pages/modules/Expense/DailyExpensesPage";
import InvoicePage from "../pages/modules/Invoice/InvoicePage";
import JournalEntryPage from "../pages/modules/JournalEntry/JournalEntryPage";
import PersonalTransactionPage from "../pages/modules/PersonalTransaction/PersonalTransactionPage";
import ProductPage from "../pages/modules/Product/ProductPage";
import SupplierProducts from "../pages/modules/Product/Product";
import PurchasePage from "../pages/modules/Purchase/PurchasePage";
import StockMovementPage from "../pages/modules/StockMovement/StockMovementPage";
import SupplierPage from "../pages/modules/Supplier/SupplierPage";
import TransferPage from "../pages/modules/Transfer/TransferPage";
import ProductInsights from "../pages/modules/Advisory/ProductInsights";

import Subscription from "../pages/Subscription";
import PrivateRoute from "./PrivateRoute";
import { SubscriptionGuard } from "./SubscriptionGuard";
import { getToken } from "../components/utils/LocalStore";
import SpecificProductAnalysis from "../pages/modules/Product/SpecificProductAnalysis";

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
