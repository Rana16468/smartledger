import { useEffect, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import { API_BASE_URL } from "./lib/api";
import { useAppDispatch, useAppSelector } from "./redux/hooks";
import { setCredentials } from "./redux/slices/authSlice";
import { TOKEN_NAME, tokenRecorded } from "./components/utils/LocalStore";

export default function App() {
  const dispatch = useAppDispatch();
  const dark = useAppSelector((state) => state.ui.dark);
  const isAuthenticated = useAppSelector(
    (state) => state.auth.isAuthenticated,
  );
  const [restoringSession, setRestoringSession] = useState(true);
  const restoreAttempted = useRef(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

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
        Checking your sign-in…
      </main>
    );
  }

  return <Outlet />;
}
