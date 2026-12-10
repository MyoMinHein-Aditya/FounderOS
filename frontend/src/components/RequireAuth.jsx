import { Navigate, Outlet } from "react-router-dom";
import { useMe } from "../hooks/useMe";
import { clearToken, getToken, homeFor, roleOf } from "../utils/auth";
import { ErrorNotice, Spinner } from "./States";

// Route guard. The API enforces access; this keeps people on pages meant for their role.
export function RequireAuth({ children }) {
  const hasToken = !!getToken();
  const { data: user, error, refetch } = useMe();

  if (!hasToken) return <Navigate to="/" replace />;

  if (!user) {
    if (!error) return <div className="min-h-screen flex items-center justify-center"><Spinner label="Checking your session..." /></div>;
    if ([401, 403, 404].includes(error.response?.status)) {
      clearToken();
      return <Navigate to="/" replace />;
    }
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <ErrorNotice error={error} onRetry={refetch} />
      </div>
    );
  }

  return children ?? <Outlet />;
}

export function RequireRole({ role }) {
  const { data: user } = useMe();
  if (!user) return null;
  if (roleOf(user) !== role) return <Navigate to={homeFor(roleOf(user))} replace />;
  return <Outlet />;
}

// Sign-in pages: someone already signed in goes to their own home.
export function PublicOnly({ children }) {
  const { data: user } = useMe();
  if (getToken() && user) return <Navigate to={homeFor(roleOf(user))} replace />;
  return children;
}
