import React from 'react'
import { Routes, Route, Navigate, useNavigate, useParams } from 'react-router-dom'
import Navbar from './Component/Navbar/Navbar'
import Home from './Component/Home/Home'
import Active from './Component/Home/Batches'
import MyCourses from './Component/MyCourses/MyCourses'
import CourseView from './Component/MyCourses/CourseView'
import { CourseBuilder } from '../features/course-builder'
import MyBatchs from './Component/MyBatchs/MyBatchs'
import BatchDetails from './Component/MyBatchs/BatchDetails'
import Profile from './Component/Profile/Profile'
import EditProfile from './Component/Profile/EditProfile'
import TrainerSettings from './Component/Settings/TrainerSettings'
import './TrainerGlobal.css'
import './TrainerApp.css'
import { useTrainerBootstrap } from '../hooks/useTrainerBootstrap'
import { useCourse } from '../hooks/useCourses'
import Loader from '../components/common/Loader/Loader'
import TrainerStatus from './components/TrainerStatus'
import AnnouncementBanner from '../components/common/AnnouncementBanner/AnnouncementBanner'
import useJoinClassDeepLink from '../hooks/useJoinClassDeepLink'
import TrainerDailyReport from './components/reports/TrainerDailyReport'
import TrainerTasks from './Component/Tasks/TrainerTasks'
import TrainerTaskDetail from './Component/Tasks/TrainerTaskDetail'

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
  useJoinClassDeepLink();

  return (
    <div className="trainer-app">
      <Navbar />
      <AnnouncementBanner source="trainer" />
      <main className="main-content">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="batches" element={<MyBatchs />} />
          <Route path="batches/:batchId" element={<BatchDetails />} />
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
  )
}

export default TrainerApp
