import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import "./App.css";
import SignIn from "./pagesAuth/login/SignIn";
import StudentSignup from "./pagesAuth/signup/StudentSignup";
import ResetPassword from "./pagesAuth/login/ResetPassword";
import MagicLogin from "./pagesAuth/login/MagicLogin";
import PrivacyPolicy from "./pagesAuth/Privacy";
import AuthBootstrap from "./components/auth/AuthBootstrap";
import GuestOnlyRoute from "./components/auth/GuestOnlyRoute";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import Unauthorized from "./components/auth/Unauthorized";
import Loader from "./components/common/Loader/Loader";

const TrainerApp = lazy(() => import("./pagesTrainer/TrainerApp"));
const StudentApp = lazy(() => import("./pagesStudent/StudentApp"));
const AdminApp = lazy(() => import("./pagesAdmin/AdminApp"));

const CompilerRedirect = () => {
  const location = useLocation();
  return <Navigate to={`/student-dashboard/compiler${location.search}`} replace />;
};

const App = () => {
  return (
    <BrowserRouter>
      <AuthBootstrap>
        <Suspense fallback={<Loader message="Loading…" />}>
          <Routes>
            <Route path="/" element={<GuestOnlyRoute><SignIn /></GuestOnlyRoute>} />
            <Route path="/login" element={<GuestOnlyRoute><SignIn /></GuestOnlyRoute>} />
            <Route path="/signup" element={<GuestOnlyRoute><StudentSignup /></GuestOnlyRoute>} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />
            <Route path="/magic-login/:token" element={<MagicLogin />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/compiler" element={<CompilerRedirect />} />

            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminApp />
                </ProtectedRoute>
              }
            />
            <Route
              path="/trainer-dashboard/*"
              element={
                <ProtectedRoute allowedRoles={["trainer", "instructor"]}>
                  <TrainerApp />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student-dashboard/*"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <StudentApp />
                </ProtectedRoute>
              }
            />
          </Routes>
        </Suspense>
      </AuthBootstrap>
    </BrowserRouter>
  );
};

export default App;
