import React from 'react'
import { Routes, Route, Navigate, useNavigate, useParams, useLocation } from 'react-router-dom'
import TrainerShell from './components/Shell/TrainerShell'
import TrainerDashboard from './components/Dashboard/TrainerDashboard'
import MyCourses from './components/MyCourses/MyCourses'
import CourseView from './components/MyCourses/CourseView'
import { CourseBuilder } from '../features/course-builder'
import MyBatchs from './components/MyBatchs/MyBatchs'
import BatchDetails from './components/MyBatchs/BatchDetails'
import TrainerClassroom from './components/Classroom/TrainerClassroom'
import Profile from './components/Profile/Profile'
import EditProfile from './components/Profile/EditProfile'
import './TrainerGlobal.css'
import './TrainerApp.css'
import { useCourse } from '../hooks/useCourses'
import Loader from '../components/common/Loader/Loader'
import TrainerStatus from './components/TrainerStatus'
import AnnouncementBanner from '../components/common/AnnouncementBanner/AnnouncementBanner'
import TrainerLiveClassReminder from './components/LiveClassReminder/TrainerLiveClassReminder'
import useJoinClassDeepLink from '../hooks/useJoinClassDeepLink'
import TrainerDailyReport from './components/reports/TrainerDailyReport'
import TrainerTasks from './components/Tasks/TrainerTasks'
import TrainerTaskDetail from './components/Tasks/TrainerTaskDetail'
import ClassStudio from './components/ClassStudio/ClassStudio'
import TrainerStudents from './components/Students/TrainerStudents'

function EditCoursePage() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { isLoading, isError, refetch } = useCourse(courseId);
  const backToCourse = () => navigate(`/trainer-dashboard/courses/${courseId}`);

  if (isLoading) return <Loader message="Loading course..." />;
  if (isError) {
    return (
      <TrainerStatus
        message="This course could not be loaded."
        onRetry={() => refetch()}
        onBack={() => navigate('/trainer-dashboard/courses')}
        backLabel="Back to courses"
      />
    );
  }

  return (
    <CourseBuilder
      isEditMode
      courseIdToEdit={courseId}
      onBack={backToCourse}
      onSave={backToCourse}
    />
  );
}

function CreateCoursePage() {
  const navigate = useNavigate();
  const backToCourses = () => navigate('/trainer-dashboard/courses');

  return (
    <CourseBuilder
      onBack={backToCourses}
      onSave={backToCourses}
    />
  );
}

function TrainerApp() {
  useJoinClassDeepLink({ role: "trainer" });
  const location = useLocation();
  const hideChrome = /\/classroom\/?$|\/classroom\//.test(location.pathname);

  const pages = (
    <div className={`main-content${hideChrome ? " main-content--classroom" : ""}`}>
      <Routes>
        <Route index element={<TrainerDashboard />} />
        <Route path="students" element={<TrainerStudents />} />
        <Route path="batches" element={<MyBatchs />} />
        <Route path="batches/:batchId" element={<BatchDetails />} />
        <Route path="batches/:batchId/classroom" element={<TrainerClassroom />} />
        <Route path="class-studio" element={<ClassStudio />} />
        <Route path="tasks" element={<TrainerTasks />} />
        <Route path="tasks/:taskId" element={<TrainerTaskDetail />} />
        <Route path="daily-report" element={<TrainerDailyReport />} />
        <Route path="courses" element={<MyCourses />} />
        <Route path="courses/new" element={<CreateCoursePage />} />
        <Route path="courses/:courseId/edit" element={<EditCoursePage />} />
        <Route path="courses/:courseId" element={<CourseView />} />
        <Route path="profile" element={<Profile />} />
        <Route path="profile/edit" element={<EditProfile />} />
        <Route path="settings" element={<Navigate to="/trainer-dashboard/profile?section=alerts" replace />} />
        <Route path="*" element={<Navigate to="/trainer-dashboard" replace />} />
      </Routes>
    </div>
  );

  return (
    <div className="trainer-app">
      {hideChrome ? (
        pages
      ) : (
        <TrainerShell>
          <AnnouncementBanner source="trainer" />
          {pages}
        </TrainerShell>
      )}
      <TrainerLiveClassReminder />
    </div>
  );
}

export default TrainerApp;
