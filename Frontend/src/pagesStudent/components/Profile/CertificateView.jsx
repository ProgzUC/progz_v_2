import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./ProfilePage.css";
import { FaArrowLeft } from "react-icons/fa";
import { useStudentProfile } from "../../../hooks/useStudentProfile";
import { useStudentCourses } from "../../../hooks/useStudentCourses";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

const formatCertDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
};

const buildCertData = (course, studentName) => ({
    studentName: studentName || "Student",
    courseName: course.courseName || course.title || "Course",
    startDate: formatCertDate(course.enrolledAt) || "—",
    completionDate: formatCertDate(course.completedAt) || formatCertDate(new Date()),
    courseId: course.courseId || course.id || null,
});

const CertificateDocument = ({ certData, onBack, backLabel }) => {
    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="certificate-view-page">
            <div className="certificate-view-header">
                <button className="back-btn" onClick={onBack} title={backLabel}>
                    <FaArrowLeft /> <span>{backLabel}</span>
                </button>
                <button className="profile-save-btn" onClick={handlePrint}>
                    Download / Print Certificate
                </button>
            </div>

            <div className="certificate-paper-container" id="certificate-print-area">
                <div className="premium-cert-container">
                    <div className="cert-border-outer">
                        <div className="cert-border-inner">
                            <div className="cert-content">
                                <div className="cert-logo">
                                    <span className="logo-text">ProgZ</span>
                                    <span className="logo-dot">.</span>
                                </div>
                                <h1 className="cert-title">Certificate of Completion</h1>
                                <p className="cert-subtitle">This is to certify that</p>
                                <h2 className="student-name-display">{certData.studentName}</h2>
                                <p className="cert-body">
                                    has successfully completed the professional course in
                                </p>
                                <h3 className="course-name-display">{certData.courseName}</h3>

                                <div className="cert-dates-grid">
                                    <div className="date-item">
                                        <span className="date-label">Start Date</span>
                                        <span className="date-value">{certData.startDate}</span>
                                    </div>
                                    <div className="date-item">
                                        <span className="date-label">Completion Date</span>
                                        <span className="date-value">{certData.completionDate}</span>
                                    </div>
                                </div>

                                <div className="cert-footer-layout">
                                    <div className="signature-area">
                                        <div className="signature-line"></div>
                                        <span className="signature-label">Program Director</span>
                                    </div>
                                    <div className="progz-stamp">
                                        <div className="stamp-inner">
                                            <span>Trained with</span>
                                            <strong>ProgZ</strong>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const CertificateView = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const stateCert = location.state?.certData || null;
    const { data: profile, isLoading: profileLoading, isError: profileError, refetch: refetchProfile } = useStudentProfile();
    const { data: coursesData, isLoading: coursesLoading, isError: coursesError, refetch: refetchCourses } = useStudentCourses();
    const [selectedCourseId, setSelectedCourseId] = useState(null);

    const studentName = profile?.name || "Student";
    const completedCourses = useMemo(
        () => (coursesData?.enrolledCourses || []).filter((course) => (course.progressPercentage || 0) >= 100),
        [coursesData]
    );

    const selectedCourse = completedCourses.find(
        (course) => String(course.courseId) === String(selectedCourseId)
    );

    if (stateCert && !selectedCourseId) {
        return (
            <CertificateDocument
                certData={stateCert}
                onBack={() => navigate("/student-dashboard/profile")}
                backLabel="Back to Profile"
            />
        );
    }

    if (profileLoading || coursesLoading) {
        return <Loader message="Loading certificates..." />;
    }

    if (profileError || coursesError) {
        return (
            <ErrorState
                title="Certificates could not be loaded"
                message="Your course progress did not come through."
                onRetry={() => {
                    refetchProfile();
                    refetchCourses();
                }}
                onBack={() => navigate("/student-dashboard")}
                backLabel="Back to dashboard"
            />
        );
    }

    if (selectedCourse) {
        return (
            <CertificateDocument
                certData={buildCertData(selectedCourse, studentName)}
                onBack={() => setSelectedCourseId(null)}
                backLabel="All certificates"
            />
        );
    }

    return (
        <div className="certificate-gallery-page">
            <header className="certificate-gallery-header">
                <p className="certificate-gallery-kicker">Achievements</p>
                <h1>Certificates &amp; Portfolio</h1>
                <p>Open a certificate for any course you have completed.</p>
            </header>

            {completedCourses.length === 0 ? (
                <EmptyState
                    title="No certificates yet"
                    message="Finish every lesson in a course to unlock its certificate of completion."
                    icon="bi-award"
                    actionLabel="Go to My Courses"
                    onAction={() => navigate("/student-dashboard/my-courses")}
                />
            ) : (
                <ul className="certificate-gallery-list">
                    {completedCourses.map((course) => (
                        <li key={course.courseId}>
                            <button
                                type="button"
                                className="certificate-gallery-card"
                                onClick={() => setSelectedCourseId(course.courseId)}
                            >
                                <span className="certificate-gallery-icon" aria-hidden="true">
                                    <i className="bi bi-award-fill"></i>
                                </span>
                                <span className="certificate-gallery-copy">
                                    <strong>{course.courseName}</strong>
                                    <em>{course.batchName || "Completed course"}</em>
                                </span>
                                <span className="certificate-gallery-open">View certificate</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default CertificateView;
