import React, { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FaBook,
  FaCopy,
  FaEdit,
  FaPlay,
  FaImage,
  FaStar,
} from "react-icons/fa";
import {
  BiChevronRight,
  BiTime,
  BiBook,
  BiLayer,
  BiLogoHtml5,
  BiLogoCss3,
  BiLogoBootstrap,
  BiLogoJavascript,
} from "react-icons/bi";
import "./CourseView.css";
import { getHtmlPlainText, hasMeaningfulHtml } from "../../../components/common/RichTextEditor/richTextUtils";
import SectionDetails from "../../../components/common/CourseCurriculum/SectionDetails";
import CoursePreviewModal from "../../../components/common/CoursePreviewModal/CoursePreviewModal";
import { useCourse } from "../../../hooks/useCourses";
import Loader from "../../../components/common/Loader/Loader";
import { formatTopicLabel } from "../../../utils/curriculumLabel";
import TrainerStatus from '../TrainerStatus';
import ModuleNavigator from "../../../components/common/ModuleNavigator/ModuleNavigator";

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

function formatDuration(hours, months) {
  const parts = [];
  const monthsNum = Number(months);
  if (!Number.isNaN(monthsNum) && monthsNum > 0) {
    parts.push(`${monthsNum} month${monthsNum === 1 ? "" : "s"}`);
  }
  const hoursNum = Number(hours);
  if (!Number.isNaN(hoursNum) && hoursNum > 0) {
    parts.push(`${hoursNum}h`);
  }
  return parts.length ? parts.join(" · ") : null;
}

function getCourseLogo(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.includes("html")) return <BiLogoHtml5 className="cv-brand-logo html" />;
  if (lower.includes("css")) return <BiLogoCss3 className="cv-brand-logo css" />;
  if (lower.includes("bootstrap")) return <BiLogoBootstrap className="cv-brand-logo bootstrap" />;
  if (lower.includes("javascript") || /\bjs\b/.test(lower)) {
    return <BiLogoJavascript className="cv-brand-logo js" />;
  }
  return null;
}

const CourseView = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const { data: fullCourse, isLoading, isError, refetch } = useCourse(courseId);

  const [selectedModuleIndex, setSelectedModuleIndex] = useState(0);
  const [expandedSection, setExpandedSection] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  const course = fullCourse;
  const modules = course?.modules || [];
  const lessonsCount = modules.reduce((acc, mod) => acc + (mod.sections?.length || 0), 0);
  const displayId = course?.courseId && course.courseId !== course?._id ? course.courseId : course?._id || "";
  const thumbnailUrl = course?.thumbnail?.url || null;
  const courseName = course?.courseName || course?.title || "";
  const category = course?.category || course?.zenCourseType || "";
  const durationLabel = formatDuration(
    course?.courseDuration || course?.duration,
    course?.courseDurationMonths || course?.durationMonths
  );
  const descriptionText = hasMeaningfulHtml(course?.courseDescription)
    ? getHtmlPlainText(course?.courseDescription)
    : "";
  const thumbLines = useMemo(() => getThumbLines(courseName), [courseName]);

  const selectedModule = modules[selectedModuleIndex] || modules[0] || null;
  const selectedIndex = modules[selectedModuleIndex] ? selectedModuleIndex : 0;

  const copyCourseId = async () => {
    try {
      await navigator.clipboard.writeText(String(displayId));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  if (isLoading) return <Loader message="Loading course details..." />;
  if (isError || !course) {
    return (
      <TrainerStatus
        message="This course could not be loaded."
        onRetry={() => refetch()}
        onBack={() => navigate("/trainer-dashboard/courses")}
        backLabel="Back to courses"
      />
    );
  }

  const courseLogo = getCourseLogo(courseName);
  const levelLabel = course.level || course.difficulty || "";

  return (
    <div className="pz-frame course-view-page">
      <div className="cv-page-inner">
        <section className="cv-hero-card">
          <div className="cv-hero-top">
            <button type="button" className="pz-back" onClick={() => navigate("/trainer-dashboard/courses")}>
              <i className="bi bi-arrow-left" aria-hidden="true" /> All courses
            </button>
            {displayId && (
            <button type="button" className="cv-course-id" onClick={copyCourseId} title="Copy course ID">
              <span>Course ID: {displayId}</span>
              <FaCopy />
              {copied && <em>Copied</em>}
            </button>
            )}
          </div>

          <div className="cv-hero-body">
            <div className="cv-hero-thumb">
            {thumbnailUrl ? (
              <img src={thumbnailUrl} alt="" className="cv-hero-thumb-img" />
            ) : (
              <div className="cv-hero-thumb-brand">
                {courseLogo || (
                  <p className="cv-hero-thumb-title">
                    {thumbLines.map((line) => (
                      <span key={line}>{line}</span>
                    ))}
                  </p>
                )}
              </div>
            )}
            {levelLabel && (
              <span className="cv-level-badge">
                <FaStar /> {levelLabel}
              </span>
            )}
          </div>

          <div className="cv-hero-copy">
            {category && <span className="cv-category-pill">{category}</span>}
            <h1>{courseName}</h1>
            {descriptionText ? (
              <p className="cv-hero-desc">{descriptionText}</p>
            ) : null}
            <div className="cv-hero-meta">
              <span><BiBook /> {lessonsCount} Lessons</span>
              <span><BiLayer /> {modules.length} Modules</span>
              {durationLabel && <span><BiTime /> {durationLabel} Total</span>}
            </div>
            <div className="cv-hero-actions">
              <button type="button" className="cv-preview-btn" onClick={() => setShowPreview(true)}>
                <span className="cv-play-circle"><FaPlay /></span>
                Preview
              </button>
              <button type="button" className="cv-edit-btn" onClick={() => navigate(`/trainer-dashboard/courses/${courseId}/edit`)}>
                <span className="cv-edit-icon"><FaEdit /></span>
                Edit course
              </button>
            </div>
          </div>

          <div className="cv-hero-art" aria-hidden="true">
            <div className="cv-hero-window">
              <div className="cv-hero-dots"><span /><span /><span /></div>
              <div className="cv-hero-window-body">
                <code>{'</>'}</code>
                <span className="cv-hero-photo"><FaImage /></span>
              </div>
            </div>
          </div>
          </div>
        </section>

        <section className="cv-curriculum-card">
          <div className="cv-column-header">
            <span className="cv-card-heading">
              <FaBook /> Curriculum
            </span>
          </div>

          {modules.length === 0 && <div className="cv-empty-state">No modules found</div>}

          {modules.length > 0 && selectedModule && (
            <>
              <ModuleNavigator
                modules={modules}
                activeIndex={selectedIndex}
                onSelect={(index) => {
                  setSelectedModuleIndex(index);
                  setExpandedSection(null);
                }}
              />
              <div className="cv-module-list">
                <div className="cv-module-row open">
                  <div className="cv-module-toggle cv-module-toggle-static">
                    <span className="cv-module-index">{String(selectedIndex + 1).padStart(2, "0")}</span>
                    <span className="cv-module-toggle-text">
                      <span className="cv-module-title">{selectedModule.title || `Module ${selectedIndex + 1}`}</span>
                      <span className="cv-module-sub">
                        {(selectedModule.sections?.length || 0)} section{(selectedModule.sections?.length || 0) === 1 ? "" : "s"}
                      </span>
                    </span>
                    <span className="cv-module-meta">
                      <span className="cv-module-lessons">
                        <BiBook /> {selectedModule.sections?.length || 0} Lessons
                      </span>
                    </span>
                  </div>
                  <div className="cv-module-body">
                    {(selectedModule.sections?.length || 0) === 0 && (
                      <div className="cv-empty-state">No sections in this module</div>
                    )}
                    {selectedModule.sections?.map((sec, idx) => {
                      const isSectionOpen =
                        expandedSection?.moduleIndex === selectedIndex &&
                        expandedSection?.sectionIndex === idx;
                      return (
                        <div key={sec._id || idx} className={`cv-section-card ${isSectionOpen ? "open" : ""}`}>
                          <button
                            type="button"
                            className={`cv-section-toggle ${isSectionOpen ? "active" : ""}`}
                            onClick={() =>
                              setExpandedSection(isSectionOpen ? null : { moduleIndex: selectedIndex, sectionIndex: idx })
                            }
                          >
                            <span>{formatTopicLabel(sec.sectionName || sec.title, selectedIndex, idx)}</span>
                            <BiChevronRight className="cv-list-icon" />
                          </button>
                          {isSectionOpen && (
                            <div className="cv-section-details">
                              <SectionDetails sec={sec} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {showPreview && (
        <CoursePreviewModal
          course={course}
          viewOnly
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
};

export default CourseView;
