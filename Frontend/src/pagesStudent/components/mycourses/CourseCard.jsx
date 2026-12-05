import React, { useState, useMemo, useRef } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import "./CourseCard.css";
import Introduction from "../Introduction/Introduction";
import { useStudentCourses, useCourseProgress } from "../../../hooks/useStudentCourses";
import { useJoinClass } from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState, Skeleton } from "../../../components/common/PageState";
import ImageWithFallback from "../../../components/common/ImageWithFallback/ImageWithFallback";
import { BiCodeAlt } from "react-icons/bi";
import { formatNextClass, formatScheduleHm } from "../../utils/formatNextClass";
import { isHtmlEmpty } from "../../../components/common/RichTextEditor/richTextUtils";
import { showError, showSuccess } from "../../../utils/toast";

const THUMB_SKIP_WORDS = new Set([
    "complete", "course", "courses", "the", "a", "an", "and",
    "of", "for", "in", "to", "with", "using", "web", "development",
]);

function getThumbLines(name) {
    const words = String(name || "Course")
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .trim()
        .split(/\s+/)
        .filter((word) => word && !THUMB_SKIP_WORDS.has(word.toLowerCase()));

    if (words.length === 0) {
        const first = String(name || "Course").trim().split(/\s+/)[0] || "Course";
        return [first.toUpperCase()];
    }

    if (words.length === 1) return [words[0].toUpperCase()];
    return [words[0].toUpperCase(), words[1].toUpperCase()];
}

function CourseThumb({ courseName }) {
    const lines = getThumbLines(courseName);

    return (
        <div className="large-thumb large-thumb-brand fullstack-thumb">
            <div className="fullstack-grid" aria-hidden="true" />
            <div className="fullstack-code" aria-hidden="true">
                {'</>'}
            </div>
            <p className="large-thumb-serif fullstack-title">
                {lines.map((line) => (
                    <span key={line}>{line}</span>
                ))}
            </p>
        </div>
    );
}

/* ----------------------------------------------
   LARGE COURSE CARD (RIGHT SIDE)
---------------------------------------------- */
function LargeCourseCard({ course, onContinue }) {
    const progress = course.progressPercentage || 0;
    const completed = course.completedLessons || 0;
    const total = course.totalLessons || 0;
    const meetLink = course.meetLink || course.batchInfo?.meetLink || null;
    const batchId = course.batchId || course.batchInfo?._id || course.batchInfo?.id || null;
    const timing = course.classTiming || course.batchInfo?.classTiming;
    const timingLabel =
        timing?.startTime && timing?.endTime
            ? `${formatScheduleHm(timing.startTime)} – ${formatScheduleHm(timing.endTime)} IST`
            : null;
    const joinClassMutation = useJoinClass();

    const handleJoinClass = async (e) => {
        e.preventDefault();
        if (!batchId || joinClassMutation.isPending) return;

        try {
            const result = await joinClassMutation.mutateAsync(batchId);
            const link = result?.meetLink || meetLink;
            if (link) {
                window.open(link, "_blank", "noopener,noreferrer");
            }
            if (result?.status) {
                showSuccess(
                    result.joinedAt
                        ? `Marked ${result.status}: Joined at ${new Date(result.joinedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true })} IST`
                        : `Marked ${result.status}: Attendance recorded`
                );
            }
        } catch (err) {
            showError(err.response?.data?.message || err.message || "Could not join class");
        }
    };

    return (
        <div className="large-card">
            <div className="large-thumb-container">
                <CourseThumb courseName={course.courseName} />
                <div className="large-badge">
                    <span className="badge-dot">•</span> Enrolled
                </div>
            </div>

            <div className="large-content">
                <div className="large-title-row">
                    <div className="large-title-block">
                        <p className="large-title">{course.courseName}</p>
                        <span className="large-batch-pill">{course.batchName || "Enrolled"}</span>
                    </div>
                    {batchId && meetLink ? (
                        <button
                            type="button"
                            className="student-join-class-btn"
                            onClick={handleJoinClass}
                            disabled={joinClassMutation.isPending}
                        >
                            <i className="bi bi-camera-video-fill" aria-hidden="true"></i>
                            {joinClassMutation.isPending ? "Joining..." : "Join Class"}
                        </button>
                    ) : null}
                </div>

                {timingLabel ? (
                    <p className="large-class-meta">
                        <i className="bi bi-clock" aria-hidden="true"></i>
                        Class: {timingLabel}
                        {Array.isArray(course.daysOfWeek) && course.daysOfWeek.length > 0
                            ? ` · ${course.daysOfWeek.join(", ")}`
                            : ""}
                    </p>
                ) : null}

                {course.nextClassAt ? (
                    <p className="large-class-meta large-next-class">
                        <i className="bi bi-calendar-event" aria-hidden="true"></i>
                        Next class:{" "}
                        {formatNextClass(
                          course.nextClassAt,
                          course.classTiming,
                          course.daysOfWeek
                        )}
                    </p>
                ) : null}

                <div className="large-course-actions">
                    <button type="button" className="student-join-class-btn" onClick={onContinue}>
                        <i className="bi bi-play-fill" aria-hidden="true"></i>
                        Continue
                    </button>
                    {batchId && (course.meetLink || meetLink) ? (
                        <button
                            type="button"
                            className="student-live-meet-btn"
                            onClick={handleJoinClass}
                            disabled={joinClassMutation.isPending}
                        >
                            <i className="bi bi-camera-video" aria-hidden="true"></i>
                            {joinClassMutation.isPending ? "Joining..." : "Join Live Class"}
                        </button>
                    ) : null}
                    {batchId ? (
                        <Link
                            className="student-attendance-link"
                            to={`/student-dashboard/my-attendance?batchId=${batchId}`}
                        >
                            <i className="bi bi-calendar-check" aria-hidden="true"></i>
                            Attendance
                        </Link>
                    ) : null}
                </div>

                <div className="large-progress-section">
                    <div className="progress-info-row">
                        <span className="progress-label">Course Progress</span>
                        <span className="progress-value">{progress}%</span>
                    </div>
                    <div className="large-progress-bar">
                        <div
                            className="large-progress-fill"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <p className="large-lessons-summary">
                        {completed} of {total} lessons completed
                    </p>
                </div>
            </div>
        </div>
    );
}

/* ----------------------------------------------
   LESSON ROW
---------------------------------------------- */
function LessonRow({ title, isLocked, onOpen, section }) {
    const handlePractice = (e) => {
        e.stopPropagation();
        if (isLocked) return;
        window.open(import.meta.env.VITE_COMPILER_BASE_URL || "/", "_blank");
    };

    // Determine if it's a coding lesson
    const challengeHtml = section?.codeChallengeInstructions || section?.challengeInstructions || "";
    const challengeFiles = [
        ...(section?.codeChallengeFile || []),
        ...(section?.codeChallengeFiles || []),
        ...(section?.challengeFiles || []),
    ];
    // Use lessonType if available, otherwise fallback to old logic
    const isCodingLesson = section?.lessonType 
        ? section.lessonType === "Coding Practice" 
        : (!isHtmlEmpty(challengeHtml) || challengeFiles.length > 0);

    return (
        <div className="lesson-row">
            <i className="bi bi-circle lesson-circle-icon"></i>
            <div className="lesson-title">{title}</div>

            <div className="lesson-action">
                {isCodingLesson && (
                    <button
                        type="button"
                        className="practice-btn"
                        onClick={handlePractice}
                        disabled={isLocked}
                        title={isLocked ? "Trainer has not released this lesson yet" : "Practice in compiler"}
                    >
                        <BiCodeAlt className="practice-icon" />
                        Practice
                    </button>
                )}

                {isLocked ? (
                    <i className="bi bi-lock-fill lock-icon"></i>
                ) : (
                    <button type="button" className="open-btn" onClick={onOpen}>Open</button>
                )}
            </div>
        </div>
    );
}

/* ----------------------------------------------
   COURSE CURRICULUM (ACCORDION STYLE)
---------------------------------------------- */
function CourseCurriculum({ modules, setViewLesson }) {
    const [expandedModuleIdx, setExpandedModuleIdx] = useState(-1);

    const toggleModule = (index) => {
        setExpandedModuleIdx(prev => prev === index ? -1 : index);
    };

    if (!modules || modules.length === 0) return null;

    const totalLessons = modules.reduce((acc, m) => acc + (m.sections?.length || 0), 0);

    return (
        <div className="course-curriculum-container">
            <div className="curriculum-header-row">
                <p className="curriculum-main-title">Course Curriculum</p>
                <span className="curriculum-stats">{modules.length} modules · {totalLessons} lessons</span>
            </div>

            <div className="curriculum-accordion">
                {modules.map((module, mIdx) => {
                    const isExpanded = expandedModuleIdx === mIdx;
                    const lessonCount = module.sections?.length || 0;
                    const completedCount = (module.sections || []).filter((s) => s.isCompleted === true).length;
                    const isModuleComplete = lessonCount > 0 && completedCount === lessonCount;
                    const moduleNum = String(mIdx + 1).padStart(2, '0');

                    return (
                        <div key={mIdx} className={`module-accordion-item ${isExpanded ? 'active' : ''} ${isModuleComplete ? 'is-complete' : ''}`}>
                            <button
                                className="module-header"
                                onClick={() => toggleModule(mIdx)}
                                aria-expanded={isExpanded}
                            >
                                <span className="module-num">{moduleNum}</span>
                                <div className="module-header-copy">
                                    <span className="module-title">{module.moduleName || module.title}</span>
                                    <span className="module-meta">{lessonCount} {lessonCount === 1 ? 'lesson' : 'lessons'}</span>
                                </div>
                                <span className={`module-status ${isModuleComplete ? 'complete' : ''}`}>
                                    {isModuleComplete ? 'Completed' : ''}
                                </span>
                            </button>

                            <div
                                className="module-body"
                                style={{
                                    maxHeight: isExpanded ? '2000px' : '0',
                                    opacity: isExpanded ? 1 : 0
                                }}
                            >
                                <div className="module-lessons-list">
                                    {(() => {
                                        const moduleVideos = module.videos || module.videoReferences || [];
                                        const moduleUnlocked = module.moduleUnlocked === true
                                            || (module.sections || []).some((s) => s.isCompleted === true);
                                        const moduleLocked = Boolean(module.recordingsLocked);

                                        if (!moduleUnlocked || (moduleVideos.length === 0 && !moduleLocked)) {
                                            return null;
                                        }

                                        return (
                                            <div className="module-videos-block">
                                                <p className="module-videos-label">Module videos</p>
                                                {moduleLocked ? (
                                                    <p className="module-videos-locked">
                                                        Recordings are locked. Ask admin to enable recording access.
                                                    </p>
                                                ) : (
                                                    <ul className="module-videos-list">
                                                        {moduleVideos.map((url, vIdx) => {
                                                            const href = typeof url === "string" ? url : url?.url;
                                                            if (!href) return null;
                                                            return (
                                                                <li key={`${mIdx}-mv-${vIdx}`}>
                                                                    <a
                                                                        href={href}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="module-video-link"
                                                                    >
                                                                        <i className="bi bi-play-circle" aria-hidden="true"></i>
                                                                        Video {vIdx + 1}
                                                                    </a>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                )}
                                            </div>
                                        );
                                    })()}
                                    {module.sections?.map((section, sIdx) => {
                                        const sectionTitle = section.sectionName || section.title;
                                        const isReleased = section.isCompleted === true;
                                        const isLocked = !isReleased;

                                        return (
                                            <LessonRow
                                                key={sIdx}
                                                title={sectionTitle}
                                                isLocked={isLocked}
                                                section={section}
                                                onOpen={() => setViewLesson(section)}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function MyCourses() {
    const { data: coursesData, isLoading: listLoading, isError, refetch } = useStudentCourses();
    const courses = useMemo(() => {
        const list = coursesData?.enrolledCourses || [];
        return [...list].sort((a, b) =>
            String(a.courseName || "").localeCompare(String(b.courseName || ""), undefined, {
                sensitivity: "base",
            })
        );
    }, [coursesData?.enrolledCourses]);

    const navigate = useNavigate();
    const [selectedCourseId, setSelectedCourseId] = useState(null);
    const [showMobileDetails, setShowMobileDetails] = useState(false);
    const [viewLesson, setViewLesson] = useState(null);
    const openedContinueKey = useRef("");

    // Get selected course from the source of truth
    const selectedCourse = courses.find(
        (c) => String(c.courseId) === String(selectedCourseId) || String(c.id) === String(selectedCourseId) || String(c._id) === String(selectedCourseId)
    ) || courses[0];

    // Fetch details for selected course to get modules/sections
    const { data: courseDetails, isLoading: detailsLoading } = useCourseProgress(selectedCourse?.courseId);

    const location = useLocation();

    // Sync selectedCourseId from location state or initial load
    React.useEffect(() => {
        if (courses.length > 0) {
            const state = location.state;
            const stateCourseId = state?.courseId;
            const isReset = state?.reset;

            const findCourseIndex = (id) => courses.findIndex(
                (c) => String(c.courseId) === String(id) || String(c.id) === String(id) || String(c._id) === String(id)
            );

            if (isReset) {
                setShowMobileDetails(false);
            } else if (stateCourseId && findCourseIndex(stateCourseId) !== -1) {
                setSelectedCourseId(stateCourseId);
                setShowMobileDetails(true);
            } else if (!selectedCourseId) {
                setSelectedCourseId(courses[0].courseId || courses[0].id || courses[0]._id);
                setShowMobileDetails(false);
            }
        }
    }, [courses, selectedCourseId, location.state]);

    // Merge course modules with lessonProgress so lock/unlock reflects trainer releases
    const displayCourse = selectedCourse ? (() => {
        const rawModules = courseDetails?.course?.modules || selectedCourse.modules || [];
        const lessonProgress = courseDetails?.lessonProgress || [];

        const modules = rawModules.map((module, modIdx) => ({
            ...module,
            sections: (module.sections || []).map((section, secIdx) => {
                const progress = lessonProgress.find(
                    (p) => Number(p.moduleIndex) === modIdx && Number(p.sectionIndex) === secIdx
                );
                return {
                    ...section,
                    isCompleted: progress?.isCompleted === true || section.isCompleted === true,
                };
            }),
        }));

        return {
            ...selectedCourse,
            modules,
            enrolledAt: courseDetails?.enrollmentDate || selectedCourse.enrolledAt,
            lessonProgress,
            meetLink: courseDetails?.batch?.meetLink || selectedCourse.meetLink || null,
            classTiming: courseDetails?.batch?.classTiming || selectedCourse.classTiming || null,
            daysOfWeek: courseDetails?.batch?.daysOfWeek || selectedCourse.daysOfWeek || [],
            batchId: courseDetails?.batch?.batchId || courseDetails?.batch?._id || selectedCourse.batchId || null,
            nextClassAt: courseDetails?.batch?.nextClassAt || selectedCourse.nextClassAt || null,
            continueLesson: selectedCourse.continueLesson || null,
            batchInfo: courseDetails?.batch || null,
        };
    })() : null;

    React.useEffect(() => {
        if (!location.state?.openContinue || detailsLoading || !displayCourse) return;
        if (String(displayCourse.courseId) !== String(location.state.courseId)) return;
        const courseKey = String(displayCourse.courseId || "");
        if (openedContinueKey.current === courseKey) return;
        const target = displayCourse.continueLesson;
        const section = displayCourse.modules?.[target?.moduleIndex]?.sections?.[target?.sectionIndex];
        openedContinueKey.current = courseKey;
        if (section?.isCompleted) setViewLesson(section);
    }, [location.state, detailsLoading, displayCourse]);

    if (listLoading) {
        return (
            <div className="container-fluid student-mycourses-page">
                <Skeleton variant="cards" label="Loading your courses" />
            </div>
        );
    }

    if (isError) {
        return (
            <div className="container-fluid student-mycourses-page">
                <ErrorState
                    title="Your courses could not be loaded"
                    message="Enrollment is still saved. Try again to refresh the list."
                    onRetry={() => refetch()}
                />
            </div>
        );
    }

    if (courses.length === 0) {
        return (
            <div className="container-fluid student-mycourses-page">
                <EmptyState
                    title="No courses enrolled yet"
                    message="Browse the catalog to see the courses your academy offers."
                    actionLabel="Browse courses"
                    onAction={() => navigate("/student-dashboard/browse")}
                />
            </div>
        );
    }

    if (!displayCourse) {
        return <Loader message="Loading..." />;
    }

    const selectCourse = (courseId) => {
        setSelectedCourseId(courseId);
        setShowMobileDetails(true);
        setViewLesson(null);
        if (window.innerWidth <= 1024) {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    };

    const courseList = (
        <>
            <div className="courses-header-left">
                <h1 className="courses-heading">My Courses</h1>
                <span className="active-badge">{courses.length} active</span>
            </div>

            <div className="card-container">
                {courses.map((course) => {
                    const progress = course.progressPercentage || 0;
                    const completedLessons = course.completedLessons || 0;
                    const totalLessons = course.totalLessons || 0;
                    const isSelected = displayCourse?.courseId === course.courseId;
                    const initial = course.courseName ? course.courseName.charAt(0).toUpperCase() : "C";

                    return (
                        <div
                            key={course.courseId}
                            className={`course-card ${isSelected ? 'selected-card' : ''}`}
                            onClick={() => selectCourse(course.courseId)}
                        >
                            <div className="card-content">
                                <ImageWithFallback
                                    src={course.thumbnail?.url}
                                    alt={course.courseName}
                                    className="course-thumb"
                                    fallbackText={initial}
                                />

                                <div className="card-details">
                                    <div className="tag-box">
                                        <span className="tag-text">{course.batchName || "COURSE"}</span>
                                    </div>

                                    <p className="course-title">{course.courseName}</p>

                                    <div className="bottom-row">
                                        <span className="percent">{progress}%</span>

                                        <div className="progress-bar-mini">
                                            <div
                                                className="progress-fill-mini"
                                                style={{ width: `${progress}%` }}
                                            />
                                        </div>

                                        <div className="lessons">
                                            <i className="bi bi-journal-text lesson-icon"></i>
                                            <span className="lesson-text">
                                                {completedLessons} of {totalLessons} Lessons
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </>
    );

    return (
        <div className={`container-fluid student-mycourses-page ${showMobileDetails ? 'mobile-show-details' : ''}`}>
            <div className="mycourses-layout">
                <aside className="mycourses-rail" aria-label="Course list">
                    <nav className="rail-nav">
                        {courses.map((course) => {
                            const isSelected = displayCourse?.courseId === course.courseId;
                            const initial = course.courseName ? course.courseName.charAt(0).toUpperCase() : "C";

                            return (
                                <button
                                    key={course.courseId}
                                    type="button"
                                    className={`rail-item ${isSelected ? "active" : ""}`}
                                    onClick={() => selectCourse(course.courseId)}
                                >
                                    <span className="rail-icon">{initial}</span>
                                    <span className="rail-text">
                                        <span className="rail-item-title">{course.courseName}</span>
                                        <span className="rail-item-meta">
                                            {course.progressPercentage || 0}% · {(course.completedLessons || 0)}/{(course.totalLessons || 0)} lessons
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </nav>
                </aside>

                <div className="mycourses-mobile-list">
                    {courseList}
                </div>

                <div className="right-section">
                    {viewLesson ? (
                        <div className="lesson-content-view">
                            <button
                                className="jc-back-btn mb-4"
                                onClick={(e) => {
                                    e.preventDefault();
                                    setViewLesson(null);
                                }}
                            >
                                <div className="back-icon-circle">
                                    <i className="bi bi-arrow-left"></i>
                                </div>
                                <span>Back to Course</span>
                            </button>
                            <Introduction
                                sectionData={viewLesson}
                                courseName={displayCourse.courseName}
                                moduleName={displayCourse.modules.find(m => m.sections.some(s => s === viewLesson))?.moduleName || ""}
                            />
                        </div>
                    ) : (
                        <>
                            {(location.state?.fromProfile || window.innerWidth <= 768) && (
                                <button
                                    className="jc-back-btn mb-4"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        if (location.state?.fromProfile) {
                                            navigate('/student-dashboard/profile');
                                        } else if (showMobileDetails && window.innerWidth <= 768) {
                                            setShowMobileDetails(false);
                                        } else {
                                            navigate(-1);
                                        }
                                    }}
                                >
                                    <div className="back-icon-circle">
                                        <i className="bi bi-arrow-left"></i>
                                    </div>
                                    <span>Back to Courses</span>
                                </button>
                            )}

                            <LargeCourseCard
                                course={displayCourse}
                                onContinue={() => {
                                    const target = displayCourse.continueLesson;
                                    const section = displayCourse.modules?.[target?.moduleIndex]?.sections?.[target?.sectionIndex];
                                    if (section?.isCompleted) setViewLesson(section);
                                }}
                            />

                            {detailsLoading ? (
                                <Loader message="Loading curriculum..." />
                            ) : displayCourse.modules && displayCourse.modules.length > 0 ? (
                                <CourseCurriculum
                                    modules={displayCourse.modules}
                                    setViewLesson={setViewLesson}
                                />
                            ) : (
                                <p style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
                                    No modules available for this course yet.
                                </p>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}




