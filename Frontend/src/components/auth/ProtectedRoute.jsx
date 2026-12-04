import { Navigate, useLocation } from "react-router-dom";
import { getAuthData } from "../../utils/authStorage";

const normalizeRole = (role) => {
  const value = String(role || "").trim().toLowerCase();
  return value === "instructor" ? "trainer" : value;
};

const ProtectedRoute = ({ children, allowedRoles }) => {
  const location = useLocation();
  const { user, isAuthenticated } = getAuthData();

  if (!isAuthenticated || !user) {
    const next = `${location.pathname}${location.search || ""}`;
    const loginPath =
      next && next !== "/" && next.startsWith("/") && !next.startsWith("//")
        ? `/login?next=${encodeURIComponent(next)}`
        : "/login";
    return <Navigate to={loginPath} replace />;
  }

  const normalizedAllowed = (allowedRoles || []).map(normalizeRole);
  const normalizedUserRole = normalizeRole(user.role);

  if (!normalizedAllowed.includes(normalizedUserRole)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export default ProtectedRoute;
