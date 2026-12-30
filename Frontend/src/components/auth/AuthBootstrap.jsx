import { useEffect, useState } from "react";
import { getMe } from "../../api/authApi";
import { getAuthData, saveAuthSession, clearAuthSession } from "../../utils/authStorage";
import Loader from "../common/Loader/Loader";

const roleHome = {
  admin: "/admin",
  trainer: "/trainer-dashboard",
  student: "/student-dashboard",
};

const redirectForRole = (role) => {
  const path = window.location.pathname || "";
  // Meet Add-on iframes must stay on /meet-addon (do not bounce to dashboard)
  if (path.startsWith("/meet-addon")) return;
  // Keep Google OAuth ?code=&state= on the landing URL until exchange finishes
  const search = new URLSearchParams(window.location.search);
  if (search.get("code") && search.get("state")) return;

  const normalizedRole = String(role || "").trim().toLowerCase();
  const destination = roleHome[normalizedRole === "instructor" ? "trainer" : normalizedRole];
  if (!destination || path.startsWith(destination)) return;
  window.location.replace(destination);
};

const AuthBootstrap = ({ children }) => {
  // Guests (login/signup) must not wait on a spinner — only stored sessions bootstrap
  const [ready, setReady] = useState(() => !getAuthData().user);

  useEffect(() => {
    let cancelled = false;

    const bootstrapSession = async () => {
      const { user } = getAuthData();

      if (!user) {
        if (!cancelled) setReady(true);
        return;
      }

      const rememberMe = !!localStorage.getItem("user");

      try {
        const meData = await getMe();
        if (meData?.user) {
          saveAuthSession({ user: meData.user, rememberMe });
          redirectForRole(meData.user.role);
        } else {
          clearAuthSession();
        }
      } catch {
        clearAuthSession();
      }

      if (!cancelled) setReady(true);
    };

    if (getAuthData().user) {
      bootstrapSession();
    }

    const resyncSession = () => {
      if (document.visibilityState === "visible" && getAuthData().user) {
        bootstrapSession();
      }
    };

    window.addEventListener("focus", resyncSession);
    document.addEventListener("visibilitychange", resyncSession);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", resyncSession);
      document.removeEventListener("visibilitychange", resyncSession);
    };
  }, []);

  if (!ready) return <Loader />;

  return children;
};

export default AuthBootstrap;
