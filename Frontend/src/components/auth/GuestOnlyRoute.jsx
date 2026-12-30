import { Navigate } from "react-router-dom";
import { getAuthData } from "../../utils/authStorage";

const roleHome = (role) => {
  const normalized = String(role || "").toLowerCase();
  if (normalized === "admin") return "/admin";
  if (normalized === "trainer" || normalized === "instructor") return "/trainer-dashboard/";
  if (normalized === "student") return "/student-dashboard/";
  return "/login";
};

const GuestOnlyRoute = ({ children }) => {
  const { user, isAuthenticated } = getAuthData();

  if (isAuthenticated && user?.role) {
    // Meet add-on iframe may land on /login — send back to add-on, not dashboard
    if (window.self !== window.top) {
      return <Navigate to="/meet-addon" replace />;
    }
    const search = new URLSearchParams(window.location.search);
    if (search.get("code") && search.get("state")) {
      return children;
    }
    return <Navigate to={roleHome(user.role)} replace />;
  }

  return children;
};

export default GuestOnlyRoute;
