import { Suspense, useEffect, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import { ConfigProvider, theme } from "antd";
import enUS from "antd/locale/en_US";
import bnBD from "antd/locale/bn_BD";
import dayjs from "dayjs";
import "dayjs/locale/bn";
import { useTranslation } from "react-i18next";
import { API_BASE_URL } from "./lib/api";
import { useAppDispatch, useAppSelector } from "./redux/hooks";
import { setCredentials } from "./redux/slices/authSlice";
import { TOKEN_NAME, tokenRecorded } from "./components/utils/LocalStore";

export default function App() {
  const dispatch = useAppDispatch();
  const dark = useAppSelector((state) => state.ui.dark);
  const { i18n, t } = useTranslation();
  const language = i18n.resolvedLanguage === "bn" ? "bn" : "en";
  const isAuthenticated = useAppSelector(
    (state) => state.auth.isAuthenticated,
  );
  const [restoringSession, setRestoringSession] = useState(true);
  const restoreAttempted = useRef(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    dayjs.locale(language === "bn" ? "bn" : "en");
  }, [language]);

  useEffect(() => {
    let active = true;
    if (isAuthenticated || restoreAttempted.current) {
      setRestoringSession(false);
      return () => {
        active = false;
      };
    }
    restoreAttempted.current = true;

    const restoreSession = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/user/refresh-token`, {
          method: "POST",
          credentials: "include",
        });
        if (response.status === 401) return;
        const payload = (await response.json()) as {
          success?: boolean;
          message?: string;
          data?: {
            accessToken?: string;
            user?: {
              id?: string;
              name?: string;
              email?: string;
              phone?: string;
              role?: string;
            };
          };
        };
        if (
          !response.ok ||
          !payload.success ||
          !payload.data?.accessToken ||
          !payload.data.user
        ) {
          throw new Error(
            payload.message || "Could not restore the saved login session.",
          );
        }
        if (!tokenRecorded(payload.data.accessToken, TOKEN_NAME)) {
          throw new Error(
            "The saved login session has expired. Please sign in again.",
          );
        }
        if (active) {
          dispatch(
            setCredentials({
              token: payload.data.accessToken,
              user: payload.data.user,
            }),
          );
        }
      } catch (error) {
        console.error("AUTH_SESSION_RESTORE_FAILED", error);
      } finally {
        if (active) setRestoringSession(false);
      }
    };

    void restoreSession();
    return () => {
      active = false;
    };
  }, [dispatch, isAuthenticated]);

  if (restoringSession) {
    return (
      <main className="grid min-h-screen place-items-center text-sm text-slate-500">
        {t("Checking your sign-in…")}
      </main>
    );
  }

  return (
    <ConfigProvider
      locale={language === "bn" ? bnBD : enUS}
      theme={{
        algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: "#4f46e5",
          colorInfo: "#4f46e5",
          colorBgLayout: dark ? "#0b1220" : "#f8fafc",
          colorBgContainer: dark ? "#111827" : "#ffffff",
          colorText: dark ? "#f8fafc" : "#0f172a",
          colorTextSecondary: dark ? "#a3b2c7" : "#64748b",
          colorBorder: dark ? "#334155" : "#e2e8f0",
          borderRadius: 8,
          controlHeight: 36,
          fontFamily: "Inter, system-ui, sans-serif",
        },
        components: {
          Button: { controlHeight: 36, paddingInline: 12 },
          Input: { controlHeight: 36 },
          InputNumber: { controlHeight: 36 },
          Select: { controlHeight: 36 },
          DatePicker: { controlHeight: 36 },
          Card: {
            bodyPadding: 16,
            bodyPaddingSM: 12,
            headerHeight: 40,
            headerPadding: 12,
            headerPaddingSM: 12,
          },
        },
      }}>
      <Suspense
        fallback={
          <main className="grid min-h-screen place-items-center text-sm text-slate-500">
            {t("Loading…")}
          </main>
        }>
        <Outlet />
      </Suspense>
    </ConfigProvider>
  );
}
