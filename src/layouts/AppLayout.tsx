import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Boxes,
  Calculator,
  ChevronDown,
  CreditCard,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  PiggyBank,
  Receipt,
  Settings as Cog,
  ShoppingCart,
  Sparkles,
  Sun,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { GROUPS, MODS } from "../lib/modules";
import { ui, useAppDispatch, useAppSelector } from "../store";
import { useSocket } from "../components/Hook/useSocket";

import {
  useAppDispatch as useReduxDispatch,
  useAppSelector as useReduxSelector,
} from "../redux/hooks";
import { logout } from "../redux/slices/authSlice";
import { deleteToken, TOKEN_NAME } from "../components/utils/LocalStore";
import { API_BASE_URL } from "../lib/api";
import { useMyProfileQuery } from "../redux/features/authApi";

const ICONS: Record<string, typeof Wallet> = {
  Sales: ShoppingCart,
  Purchases: Truck,
  Expenses: Receipt,
  Inventory: Boxes,
  "Cash & Bank": Landmark,
  "Personal Finance": PiggyBank,
  Accounting: BookOpen,
};

const link = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? "bg-brand-500 text-white" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`;

function UserAvatar({ name, photo }: { name: string; photo?: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  useEffect(() => {
    setImageFailed(false);
  }, [photo]);

  return (
    <span
      className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-100 text-sm font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-100"
      title={name}
      aria-label={`Account: ${name}`}>
      {photo && !imageFailed ? (
        <img
          className="h-full w-full object-cover"
          src={photo}
          alt={name}
          onError={() => setImageFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}

function Sidebar({ close }: { close?: () => void }) {
  const [open, setOpen] = useState<string[]>(["Sales", "Accounting"]);
  const location = useLocation();
  const advisoryRoutes = [
    "/product-insights",
   
  ];
  const isAdvisoryActive = advisoryRoutes.includes(location.pathname);
  const [advisoryOpen, setAdvisoryOpen] = useState(isAdvisoryActive);
  useEffect(() => {
    if (isAdvisoryActive) setAdvisoryOpen(true);
  }, [isAdvisoryActive]);
  const toggle = (group: string) =>
    setOpen((groups) =>
      groups.includes(group)
        ? groups.filter((item) => item !== group)
        : [...groups, group],
    );

  return (
    <nav className="flex h-full w-64 flex-col gap-1 overflow-y-auto border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center gap-2 px-2 text-lg font-bold">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-white">
          <Wallet size={18} />
        </span>
        Finora
        {close && (
          <button className="ml-auto" onClick={close} aria-label="Close menu">
            <X size={18} />
          </button>
        )}
      </div>
      <NavLink to="/" end className={link} onClick={close}>
        <LayoutDashboard size={18} />
        Dashboard
      </NavLink>
      {GROUPS.map((group) => {
        const Icon = ICONS[group] || Wallet;
        return (
          <div key={group}>
            <button
              onClick={() => toggle(group)}
              className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <Icon size={18} />
              {group}
              <ChevronDown
                size={14}
                className={`ml-auto transition ${open.includes(group) ? "rotate-180" : ""}`}
              />
            </button>
            {open.includes(group) && (
              <div className="ml-4 mt-1 flex flex-col gap-1 border-l border-slate-200 pl-3 dark:border-slate-700">
                {MODS.filter((module) => module.group === group).map(
                  (module) => (
                    <NavLink
                      key={module.key}
                      to={`/m/${module.key}`}
                      className={link}
                      onClick={close}>
                      {module.title}
                    </NavLink>
                  ),
                )}
                {group === "Accounting" && (
                  <NavLink to="/ledger" className={link} onClick={close}>
                    Ledger & Trial Balance
                  </NavLink>
                )}
              </div>
            )}
          </div>
        );
      })}
      <NavLink to="/reports" className={link} onClick={close}>
        <BarChart3 size={18} />
        Financial Reports
      </NavLink>
      <NavLink to="/analysis" className={link} onClick={close}>
        <Calculator size={18} />
        Financial Analysis
      </NavLink>
      <NavLink to="/intelligence" className={link} onClick={close}>
        <Sparkles size={18} />
        Winning Product
      </NavLink>

      <div>
        <button
          type="button"
          onClick={() => setAdvisoryOpen((isOpen) => !isOpen)}
          aria-expanded={advisoryOpen}
          className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800">
          <Sparkles size={18} />
          AI Analysis
          <ChevronDown
            size={14}
            className={`ml-auto transition ${advisoryOpen ? "rotate-180" : ""}`}
          />
        </button>
        {advisoryOpen && (
          <div className="ml-4 mt-1 flex flex-col gap-1 border-l border-slate-200 pl-3 dark:border-slate-700">
            <NavLink to="/product-insights" className={link} onClick={close}>
              Product Insights
            </NavLink>
          
           
          </div>
        )}
      </div>
      <NavLink to="/subscription" className={link} onClick={close}>
        <CreditCard size={18} />
        Subscription
      </NavLink>
      <NavLink to="/settings" className={link} onClick={close}>
        <Cog size={18} />
        Settings
      </NavLink>
    </nav>
  );
}

export default function AppLayout() {
  const dispatchUi = useAppDispatch();
  const { dark, collapsed } = useAppSelector((state) => state.ui);
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const dispatchAuth = useReduxDispatch();
  const isAuthenticated = useReduxSelector(
    (state) => state.auth.isAuthenticated,
  );
  const authUser = useReduxSelector((state) => state.auth.user);
  const { data: profileResponse } = useMyProfileQuery(undefined, {
    skip: !isAuthenticated,
  });
  const { connected, configured } = useSocket();
  const currentUser = profileResponse?.data ?? authUser;
  const displayName = currentUser?.name?.trim() || "User";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const signOut = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/user/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok)
        throw new Error(`Logout failed with HTTP ${response.status}.`);
    } catch (error) {
      console.error("AUTH_LOGOUT_REQUEST_FAILED", error);
    } finally {
      deleteToken(TOKEN_NAME);
      dispatchAuth(logout());
    }
  };

  return (
    <div className="flex h-screen">
      {!collapsed && (
        <div className="hidden lg:block">
          <Sidebar />
        </div>
      )}
      {drawer && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <Sidebar close={() => setDrawer(false)} />
          <div
            className="flex-1 bg-black/40"
            onClick={() => setDrawer(false)}
          />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            className="btn-ghost lg:hidden"
            onClick={() => setDrawer(true)}
            aria-label="Menu">
            <Menu size={18} />
          </button>
          <button
            className="btn-ghost hidden lg:inline-flex"
            onClick={() => dispatchUi(ui.actions.toggleSidebar())}
            aria-label="Toggle sidebar">
            <PanelLeft size={18} />
          </button>
          <span className="text-sm text-slate-500">
            {currentUser?.name
              ? `${currentUser.name.trim().split(/\s+/).pop()} Trading Store`
              : "Trading Store"}
          </span>
          {configured && (
            <span
              className={`hidden items-center gap-1.5 text-xs sm:inline-flex ${connected ? "text-emerald-600" : "text-slate-400"}`}
              aria-live="polite">
              <span
                className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-400"}`}
              />
              {connected ? "Live" : "Offline"}
            </span>
          )}
          <button
            className="btn-ghost"
            onClick={() => void signOut()}
            aria-label="Sign out">
            <LogOut size={17} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
          <button
            className="btn-ghost ml-auto"
            onClick={() => dispatchUi(ui.actions.toggleDark())}
            aria-label="Toggle theme">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <UserAvatar name={displayName} photo={currentUser?.photo} />
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
