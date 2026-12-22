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

    // Get selected course from the source of truth (null means show enrolled courses grid first)
    const selectedCourse = selectedCourseId
        ? courses.find(
            (c) => String(c.courseId) === String(selectedCourseId) || String(c.id) === String(selectedCourseId) || String(c._id) === String(selectedCourseId)
        ) || null
        : null;

    // Fetch details for selected course to get modules/sections
    const { data: courseDetails, isLoading: detailsLoading } = useCourseProgress(selectedCourse?.courseId);

    const location = useLocation();

    // Sync selectedCourseId from location state (reset shows course list; courseId opens curriculum directly)
    React.useEffect(() => {
        if (courses.length > 0) {
            const state = location.state;
            const stateCourseId = state?.courseId;
            const isReset = state?.reset;

            const findCourseIndex = (id) => courses.findIndex(
                (c) => String(c.courseId) === String(id) || String(c.id) === String(id) || String(c._id) === String(id)
            );

            if (isReset) {
                setSelectedCourseId(null);
                setViewLesson(null);
                setShowMobileDetails(false);
            } else if (stateCourseId && findCourseIndex(stateCourseId) !== -1) {
                setSelectedCourseId(stateCourseId);
                setShowMobileDetails(true);
            }
        }
    }, [courses, location.state]);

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

    const selectCourse = (courseId) => {
        setSelectedCourseId(courseId);
        setShowMobileDetails(true);
        setViewLesson(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const backToCourseGrid = () => {
        setSelectedCourseId(null);
        setViewLesson(null);
        setShowMobileDetails(false);
        if (location.state?.fromProfile) {
            navigate("/student-dashboard/profile");
        } else {
            navigate("/student-dashboard/my-courses", { replace: true, state: { reset: true } });
        }
    };

    // STEP 1: Show Enrolled Courses Grid first until student clicks a course
    if (!displayCourse) {
        return (
            <div className="mc-grid-page">
                <div className="mc-grid-container">
                    <header className="mc-grid-header">
                        <div>
                            <h1>My Courses</h1>
                            <p>Select a course to open its module-wise curriculum and lessons.</p>
                        </div>
                        <span className="mc-count-pill">{courses.length} Enrolled</span>
                    </header>

                    <div className="mc-courses-grid">
                        {courses.map((course) => {
                            const progress = Math.round(Number(course.progressPercentage) || 0);
                            const completedLessons = course.completedLessons || 0;
                            const totalLessons = course.totalLessons || 0;
                            const cid = course.courseId || course.id || course._id;
                            const initial = course.courseName ? course.courseName.charAt(0).toUpperCase() : "C";

                            return (
                                <article
                                    key={cid}
                                    className="mc-course-card"
                                    onClick={() => selectCourse(cid)}
                                    role="button"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" || e.key === " ") {
                                            e.preventDefault();
                                            selectCourse(cid);
                                        }
                                    }}
                                >
                                    <div className="mc-card-top">
                                        <div className="mc-card-thumb-wrap">
                                            <ImageWithFallback
                                                src={course.thumbnail?.url}
                                                alt={course.courseName}
                                                className="mc-card-thumb"
                                                fallbackText={initial}
                                            />
                                        </div>
                                        <div className="mc-card-badges">
                                            <span className="mc-batch-badge">{course.batchName || "Enrolled"}</span>
                                            <span className="mc-pct-badge">{progress}%</span>
                                        </div>
                                    </div>

                                    <div className="mc-card-body">
                                        <h3>{course.courseName}</h3>
                                        <p className="mc-card-lessons">
                                            <i className="bi bi-journal-text" aria-hidden="true"></i>
                                            {completedLessons} of {totalLessons} lessons completed
                                        </p>

                                        <div className="mc-progress-track">
                                            <div
                                                className="mc-progress-fill"
                                                style={{ width: `${Math.min(100, progress)}%` }}
                                            />
                                        </div>
                                    </div>

                                    <div className="mc-card-footer">
                                        <span className="mc-open-cta">
                                            View Curriculum
                                            <i className="bi bi-arrow-right" aria-hidden="true"></i>
                                        </span>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                </div>
            </div>
        );
    }

    // STEP 2: Course selected — show Curriculum-wise Course View (or Lesson View)
    return (
        <div className="container-fluid student-mycourses-page student-mycourses-page--detail">
            <div className="mc-detail-shell">
                <div className="right-section">
                    {viewLesson ? (
                        <div className="lesson-content-view">
                            <button
                                type="button"
                                className="jc-back-btn mb-4"
                                onClick={(e) => {
                                    e.preventDefault();
                                    setViewLesson(null);
                                }}
                            >
                                <div className="back-icon-circle">
                                    <i className="bi bi-arrow-left"></i>
                                </div>
                                <span>Back to Curriculum</span>
                            </button>
                            <Introduction
                                sectionData={viewLesson}
                                courseName={displayCourse.courseName}
                                moduleName={displayCourse.modules.find(m => m.sections.some(s => s === viewLesson))?.moduleName || ""}
                            />
                        </div>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="jc-back-btn mb-4"
                                onClick={backToCourseGrid}
                            >
                                <div className="back-icon-circle">
                                    <i className="bi bi-arrow-left"></i>
                                </div>
                                <span>{location.state?.fromProfile ? "Back to Profile" : "Back to My Courses"}</span>
                            </button>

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




