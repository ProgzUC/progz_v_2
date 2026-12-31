import React from 'react'
import { Routes, Route, Navigate, useNavigate, useParams, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar/Navbar'
import Home from './components/Home/Home'
import Active from './components/Home/Batches'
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
import { useTrainerBootstrap } from '../hooks/useTrainerBootstrap'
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

function Dashboard() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useTrainerBootstrap();

  if (isLoading) return <Loader message="Loading dashboard..." />;
  if (isError || !data) {
    return (
      <TrainerStatus
        message="The dashboard could not be loaded."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <>
      <Home 
        trainer={data.trainer} 
        stats={data.stats} 
        data={data} 
        onNavigateToCreateCourse={() => navigate('/trainer-dashboard/courses/new')}
        onNavigateToMyCourses={() => navigate('/trainer-dashboard/courses')}
      />
      <div id="trainer-content-section" className="trainer-dashboard-batches-wrap container">
        <Active data={data} />
      </div>
    </>
  );
}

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

  return (
    <div className={`trainer-app${hideChrome ? " trainer-app--classroom" : ""}`}>
      {!hideChrome ? <Navbar /> : null}
      <div className={`trainer-shell${hideChrome ? " trainer-shell--classroom" : ""}`}>
        {!hideChrome ? <AnnouncementBanner source="trainer" /> : null}
        <TrainerLiveClassReminder />
        <main className={`main-content${hideChrome ? " main-content--classroom" : ""}`}>
          <Routes>
            <Route index element={<Dashboard />} />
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
        </main>
      </div>
    </div>
  );
}

export default TrainerApp;
