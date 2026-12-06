import { jwtDecode, JwtPayload } from "jwt-decode";
import { ReactNode, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getToken, TOKEN_NAME } from "../components/utils/LocalStore";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { logout } from "../redux/slices/authSlice";

interface PrivateRouteProps {
  children?: ReactNode;
}

interface CustomJwtPayload extends JwtPayload {
  exp?: number;
  [key: string]: unknown;
}

const PrivateRoute = ({ children }: PrivateRouteProps) => {
  const [authStatus, setAuthStatus] = useState<
    "checking" | "authorized" | "unauthorized"
  >("checking");
  const location = useLocation();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(
    (state) => state.auth.isAuthenticated,
  );

  useEffect(() => {
    const verifyAuth = () => {
      const tokenKey = TOKEN_NAME;
      const token = getToken(tokenKey);

      if (!token || typeof token !== "string") {
        sessionStorage.removeItem("userData");
        setAuthStatus("unauthorized");
        return;
      }

      try {
        const decoded = jwtDecode<CustomJwtPayload>(token);
        const currentTime = Date.now();
        if (!decoded.exp || decoded.exp * 1000 <= currentTime + 5000) {
          localStorage.removeItem(tokenKey);
          sessionStorage.removeItem("userData");
          dispatch(logout());
          setAuthStatus("unauthorized");
          return;
        }

        sessionStorage.setItem("userData", JSON.stringify(decoded));
        setAuthStatus("authorized");
      } catch {
        localStorage.removeItem(tokenKey);
        sessionStorage.removeItem("userData");
        dispatch(logout());
        setAuthStatus("unauthorized");
      }
    };

    verifyAuth();
  }, [location.pathname, dispatch, isAuthenticated]);

  if (!isAuthenticated || authStatus === "unauthorized") {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (authStatus === "checking") {
    return (
      <div className="flex h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};

export default PrivateRoute;
