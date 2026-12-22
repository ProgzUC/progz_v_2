import React from "react";
import { Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { logout } from "../api/authApi";
import { showSuccess } from "../utils/toast";
import StudentDashboard from "./components/Dashboard/StudentDashboard";
import CategoryPage from "./components/Category/CategoryPage";
import ProfilePage from "./components/Profile/ProfilePage";
import CertificateView from "./components/Profile/CertificateView";
import Dashboard from "./components/mycourses/CourseCard";
import StudentAttendance from "./components/attendance/StudentAttendance";
import CompilerPage from "./components/Compiler/CompilerPage";
import MyBatches from "./components/MyBatches/MyBatches";
import StudentTasks from "./components/Tasks/StudentTasks";
import StudentTaskDetail from "./components/Tasks/StudentTaskDetail";
import StudentSectionPlaceholder from "./components/Placeholder/StudentSectionPlaceholder";
import StudentClassroomHub from "./components/Classroom/StudentClassroomHub";
import StudentAnnouncements from "./components/Announcements/StudentAnnouncements";
import StudentProgress from "./components/Progress/StudentProgress";

import Header from "./components/Header/Header";
import CourseDetails from "./components/CourseDetails/CourseDetails";
import AnnouncementBanner from "../components/common/AnnouncementBanner/AnnouncementBanner";
import LiveClassReminder from "./components/LiveClassReminder/LiveClassReminder";
import StudentClassroom from "./components/Classroom/StudentClassroom";
import useJoinClassDeepLink from "../hooks/useJoinClassDeepLink";
import "./StudentGlobal.css";

export default function StudentApp() {
  const navigate = useNavigate();
  const location = useLocation();
  useJoinClassDeepLink();

  const hideChrome = /\/classroom\/[^/]+/.test(location.pathname);

  const handleLogout = async () => {
    await logout();
    showSuccess("Logged out successfully");
    navigate('/');
  };

  return (
    <div className={`student-app-layout student-header${hideChrome ? " student-app-layout--classroom" : ""}`}>
      {!hideChrome ? <Header onLogout={handleLogout} /> : null}
      <div className={`student-shell${hideChrome ? " student-shell--classroom" : ""}`}>
        {!hideChrome ? <AnnouncementBanner source="student" /> : null}
        <LiveClassReminder />
        <main className={`student-main-content${hideChrome ? " student-main-content--classroom" : ""}`}>
          <Routes>
            <Route path="/" element={<StudentDashboard />} />
            <Route path="/browse" element={<CategoryPage />} />
            <Route path="/course-details/:courseId" element={<CourseDetails />} />
            <Route path="/course-details" element={<CourseDetails />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/certificate" element={<CertificateView />} />
            <Route path="/my-courses" element={<Dashboard />} />
            <Route path="/my-batches" element={<MyBatches />} />
            <Route path="/tasks" element={<StudentTasks />} />
            <Route path="/tasks/:taskId" element={<StudentTaskDetail />} />
            <Route path="/compiler" element={<CompilerPage />} />
            <Route path="/my-attendance" element={<StudentAttendance />} />
            <Route path="/classroom/:batchId" element={<StudentClassroom />} />
            <Route path="/classroom" element={<StudentClassroomHub />} />
            <Route
              path="/class-studio"
              element={
                <StudentSectionPlaceholder
                  icon="bi-easel2-fill"
                  title="Class Studio"
                  description="Interactive class slides and live studio materials from your trainers will appear here."
                  actionLabel="Open Classroom"
                  actionTo="/student-dashboard/classroom"
                />
              }
            />
            <Route path="/progress" element={<StudentProgress />} />
            <Route
              path="/projects"
              element={
                <StudentSectionPlaceholder
                  icon="bi-folder2-open"
                  title="My Projects"
                  description="Showcase your hands-on builds and project submissions here. Coming soon."
                  actionLabel="View Tasks & Assignments"
                  actionTo="/student-dashboard/tasks"
                />
              }
            />
            <Route path="/announcements" element={<StudentAnnouncements />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
