import { useMemo } from "react";
import PortalShell from "../../../components/common/PortalShell/PortalShell";
import NotificationBell from "../../../components/common/NotificationBell/NotificationBell";
import { useTheme } from "../../../context/ThemeContext";
import { getAuthData } from "../../../utils/authStorage";
import { useStudentProfile } from "../../../hooks/useStudentProfile";
import { useStudentCourses } from "../../../hooks/useStudentCourses";
import { useStudentAssignments } from "../../../hooks/useAssignments";

const HOME = "/student-dashboard";
const BRAND = { name: "ProgZ", portal: "Student", logo: "/logo.png" };

const NAV_GROUPS = [
  {
    label: "Learning",
    items: [
      { label: "Dashboard", to: HOME, end: true, icon: "bi-grid", tab: "Home" },
      { label: "Explore courses", to: `${HOME}/browse`, icon: "bi-compass" },
      { label: "My courses", to: `${HOME}/my-courses`, icon: "bi-book", state: { reset: true }, tab: "Courses" },
      { label: "My batches", to: `${HOME}/my-batches`, icon: "bi-people" },
      { label: "Classroom", to: `${HOME}/classroom`, icon: "bi-camera-video", tab: "Classroom" },
    ],
  },
  {
    label: "Practice",
    items: [
      { label: "Tasks", to: `${HOME}/tasks`, icon: "bi-clipboard-check", tab: "Tasks" },
      { label: "Compiler", to: `${HOME}/compiler`, icon: "bi-code-slash" },
      { label: "Class studio", to: `${HOME}/class-studio`, icon: "bi-easel" },
    ],
  },
  {
    label: "My record",
    items: [
      { label: "My progress", to: `${HOME}/progress`, icon: "bi-graph-up-arrow" },
      { label: "My attendance", to: `${HOME}/my-attendance`, icon: "bi-calendar-check" },
      { label: "My projects", to: `${HOME}/projects`, icon: "bi-folder2-open" },
      { label: "Certificates", to: `${HOME}/certificate`, icon: "bi-award" },
      { label: "Announcements", to: `${HOME}/announcements`, icon: "bi-megaphone" },
      { label: "My profile", to: `${HOME}/profile`, icon: "bi-person-circle" },
    ],
  },
];

const ACCOUNT_ITEMS = [
  { label: "My profile", to: `${HOME}/profile`, icon: "bi-person-circle" },
  { label: "My attendance", to: `${HOME}/my-attendance`, icon: "bi-calendar-check" },
];

export default function StudentShell({ onLogout, children }) {
  const { dark, toggleTheme } = useTheme();
  const { data: profile } = useStudentProfile();
  const { data: courses } = useStudentCourses();
  const { data: assignments } = useStudentAssignments();
  const stored = getAuthData().user;

  const buckets = assignments?.buckets;
  const openTasks =
    (buckets?.today?.length || 0) + (buckets?.pending?.length || 0) + (buckets?.overdue?.length || 0);

  const groups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.to === `${HOME}/tasks` ? { ...item, badge: openTasks } : item
        ),
      })),
    [openTasks]
  );

  const search = useMemo(() => {
    const entries = [
      ...NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => ({ label: item.label, hint: "Page", to: item.to }))
      ),
      ...(courses?.enrolledCourses || []).map((course) => ({
        id: `course-${course.courseId}`,
        label: course.courseName,
        hint: "Course",
        to: `${HOME}/course-details/${course.courseId}`,
      })),
      ...(assignments?.items || []).map((task) => ({
        id: `task-${task._id}`,
        label: task.title,
        hint: "Task",
        to: `${HOME}/tasks/${task._id}`,
      })),
    ];
    return (query) => entries.filter((entry) => entry.label?.toLowerCase().includes(query));
  }, [courses, assignments]);

  return (
    <PortalShell
      brand={BRAND}
      home={HOME}
      groups={groups}
      user={{
        name: profile?.name || stored?.name || "Student",
        email: profile?.email,
        image: profile?.profileImage,
        role: "Student",
      }}
      accountItems={ACCOUNT_ITEMS}
      search={search}
      searchPlaceholder="Search courses, tasks, pages"
      bell={<NotificationBell />}
      dark={dark}
      onToggleTheme={toggleTheme}
      onLogout={onLogout}
    >
      {children}
    </PortalShell>
  );
}
