import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PortalShell from "../../../components/common/PortalShell/PortalShell";
import NotificationBell from "../../../components/common/NotificationBell/NotificationBell";
import { useTheme } from "../../../context/ThemeContext";
import { logout } from "../../../api/authApi";
import { showSuccess } from "../../../utils/toast";
import { getAuthData } from "../../../utils/authStorage";
import { useTrainerBootstrap } from "../../../hooks/useTrainerBootstrap";
import { useTrainerCourses } from "../../../hooks/useTrainerCourses";
import { useTrainerAssignments } from "../../../hooks/useAssignments";
import { countToReview } from "../../utils/dashboard";

const HOME = "/trainer-dashboard";
const BRAND = { name: "ProgZ", portal: "Trainer", logo: "/logo.png" };

const NAV_GROUPS = [
  {
    label: "Teaching",
    items: [
      { label: "Dashboard", to: HOME, end: true, icon: "bi-grid", tab: "Home" },
      { label: "My batches", to: `${HOME}/batches`, icon: "bi-people", tab: "Batches" },
      { label: "Students", to: `${HOME}/students`, icon: "bi-person-plus" },
      { label: "Class studio", to: `${HOME}/class-studio`, icon: "bi-easel" },
      { label: "Tasks", to: `${HOME}/tasks`, icon: "bi-clipboard-check", tab: "Tasks" },
    ],
  },
  {
    label: "Records",
    items: [
      { label: "Daily report", to: `${HOME}/daily-report`, icon: "bi-clipboard-data", tab: "Report" },
      { label: "My courses", to: `${HOME}/courses`, icon: "bi-book" },
      { label: "My profile", to: `${HOME}/profile`, icon: "bi-person-circle" },
    ],
  },
];

const ACCOUNT_ITEMS = [
  { label: "My profile", to: `${HOME}/profile`, icon: "bi-person-circle" },
  { label: "Alert settings", to: `${HOME}/profile?section=alerts`, icon: "bi-bell" },
];

export default function TrainerShell({ children }) {
  const navigate = useNavigate();
  const { dark, toggleTheme } = useTheme();
  const { data } = useTrainerBootstrap();
  const { data: courses } = useTrainerCourses();
  const { data: assignments } = useTrainerAssignments();
  const trainer = data?.trainer;
  const toReview = countToReview(assignments);

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.to === `${HOME}/tasks` ? { ...item, badge: toReview } : item
        ),
      })),
    [toReview]
  );

  const search = useMemo(() => {
    const entries = [
      ...NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => ({ label: item.label, hint: "Page", to: item.to }))
      ),
      ...(data?.activeBatches || []).map((batch) => ({
        id: `batch-${batch.batchId}`,
        label: batch.batchName,
        hint: batch.courseName || "Batch",
        to: `${HOME}/batches/${batch.batchId}`,
      })),
      ...(Array.isArray(courses) ? courses : []).map((course) => {
        const courseId = course.courseId || course._id || course.id;
        return {
          id: `course-${courseId}`,
          label: course.courseName,
          hint: "Course",
          to: `${HOME}/courses/${courseId}`,
        };
      }),
    ];
    return (query) =>
      entries.filter((entry) => `${entry.label || ""} ${entry.hint}`.toLowerCase().includes(query));
  }, [data, courses]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      showSuccess("You are logged out");
      navigate("/");
    }
  };

  return (
    <PortalShell
      brand={BRAND}
      home={HOME}
      groups={groups}
      user={{
        name: trainer?.name || getAuthData().user?.name || "Trainer",
        email: trainer?.email,
        image: trainer?.profileImage,
        role: "Trainer",
      }}
      accountItems={ACCOUNT_ITEMS}
      search={search}
      searchPlaceholder="Search batches, courses, pages"
      bell={<NotificationBell settingsHref={`${HOME}/profile?section=alerts`} />}
      dark={dark}
      onToggleTheme={toggleTheme}
      onLogout={handleLogout}
    >
      {children}
    </PortalShell>
  );
}
