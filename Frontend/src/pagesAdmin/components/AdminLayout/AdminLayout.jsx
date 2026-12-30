import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PortalShell from "../../../components/common/PortalShell/PortalShell";
import NotificationBell from "../../../components/common/NotificationBell/NotificationBell";
import { applyDocumentTheme, useTheme } from "../../../context/ThemeContext";
import { AdminThemeProvider, useAdminTheme } from "../../context/AdminThemeContext";
import { usePendingUsers } from "../../../hooks/useAdminUsers";
import { logout } from "../../../api/authApi";
import { getStoredUser } from "../../../utils/authStorage";
import { confirmAction } from "../../../utils/confirmAction";
import { showSuccess } from "../../../utils/toast";
import "../../styles/admin-theme.css";

const HOME = "/admin/overview";

const NAV_GROUPS = [
  {
    label: "Academy",
    items: [
      { to: HOME, icon: "bi-grid", label: "Dashboard", end: true, tab: "Home" },
      { to: "/admin/courses", icon: "bi-book", label: "Courses" },
      { to: "/admin/batches", icon: "bi-layers", label: "Batches", tab: "Batches" },
      { to: "/admin/students", icon: "bi-mortarboard", label: "Students", tab: "Students" },
      { to: "/admin/instructors", icon: "bi-person-video3", label: "Instructors" },
      { to: "/admin/enroll", icon: "bi-person-plus", label: "Enroll students" },
      { to: "/admin/approve-users", icon: "bi-check-circle", label: "Approve users", tab: "Approve" },
    ],
  },
  {
    label: "Reports",
    items: [
      { to: "/admin/reports", icon: "bi-pie-chart", label: "Analytics", end: true },
      { to: "/admin/reports/daily", icon: "bi-calendar-day", label: "Daily report" },
      { to: "/admin/reports/attendance", icon: "bi-calendar-check", label: "Attendance" },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/admin/sync", icon: "bi-arrow-repeat", label: "Zen sync" },
      { to: "/admin/monitoring", icon: "bi-activity", label: "Monitoring" },
      { to: "/admin/recycle-bin", icon: "bi-trash3", label: "Recycle bin" },
      { to: "/admin/settings", icon: "bi-gear", label: "Settings" },
    ],
  },
];

const ACCOUNT_ITEMS = [{ to: "/admin/settings", icon: "bi-gear", label: "Settings" }];

const PAGES = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ label: item.label, hint: group.label, to: item.to }))
);
const searchPages = (query) => PAGES.filter((page) => page.label.toLowerCase().includes(query));

const AdminLayoutShell = ({ children }) => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { resolvedMode, toggleMode, accent, corners, density, customAccentStyle, branding } =
    useAdminTheme();
  const { data: pending } = usePendingUsers();
  const pendingCount = Array.isArray(pending) ? pending.length : 0;
  const name = String(getStoredUser()?.name || "").trim();

  // Dialogs and toasts live outside .layout, so the document follows the admin mode too.
  useEffect(() => {
    applyDocumentTheme(resolvedMode);
    return () => applyDocumentTheme(theme);
  }, [resolvedMode, theme]);

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.to === "/admin/approve-users" ? { ...item, badge: pendingCount } : item
        ),
      })),
    [pendingCount]
  );

  const handleLogout = async () => {
    const ok = await confirmAction({
      title: "Log out of the admin portal?",
      text: "You will need your email and password to come back.",
      icon: "bi-box-arrow-right",
      confirmButtonText: "Log out",
      cancelButtonText: "Stay",
    });
    if (!ok) return;
    await logout();
    showSuccess("You are logged out");
    navigate("/", { replace: true });
  };

  return (
    <div
      className="layout"
      data-admin-mode={resolvedMode}
      data-admin-accent={accent}
      data-admin-corners={corners}
      data-admin-density={density}
      style={customAccentStyle}
    >
      <PortalShell
        brand={{
          name: branding?.academyName?.trim() || "ProgZ Academy",
          portal: "Admin",
          logo: branding?.logoDataUrl || "/logo.png",
        }}
        home={HOME}
        groups={groups}
        user={{ name: !name || /^super\s*admin$/i.test(name) ? "Admin" : name, role: "Admin" }}
        accountItems={ACCOUNT_ITEMS}
        search={searchPages}
        searchPlaceholder="Search pages"
        bell={
          <NotificationBell variant="admin" settingsHref="/admin/settings?section=notifications" />
        }
        dark={resolvedMode === "dark"}
        onToggleTheme={toggleMode}
        onLogout={handleLogout}
      >
        <div className="content admin-page-body">{children}</div>
      </PortalShell>
    </div>
  );
};

const AdminLayout = ({ children }) => (
  <AdminThemeProvider>
    <AdminLayoutShell>{children}</AdminLayoutShell>
  </AdminThemeProvider>
);

export default AdminLayout;
