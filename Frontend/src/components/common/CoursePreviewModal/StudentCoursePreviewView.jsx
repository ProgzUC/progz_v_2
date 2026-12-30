import React, { useMemo, useState } from "react";
import { BiBook, BiCodeAlt } from "react-icons/bi";
import Introduction from "../../../pagesStudent/components/Introduction/Introduction";
import ImageWithFallback from "../ImageWithFallback/ImageWithFallback";
import "../../../pagesStudent/components/mycourses/CourseCard.css";
import "./StudentCoursePreviewView.css";
import { formatTopicLabel } from "../../../utils/curriculumLabel";

const getThumbnailUrl = (thumbnail) => {
  if (!thumbnail) return null;
  if (typeof thumbnail === "string") return thumbnail;
  if (thumbnail.url) return thumbnail.url;
  if (thumbnail instanceof File) return URL.createObjectURL(thumbnail);
  return null;
};

const fileToPreviewObject = (file) => {
  if (!file) return null;
  if (typeof file === "string") return { url: file, name: file.split("/").pop() || "File" };
  if (file instanceof File) {
    return {
      url: URL.createObjectURL(file),
      name: file.name,
      originalName: file.name,
    };
  }
  return {
    url: file.url,
    name: file.originalName || file.name || file.fileName || "File",
    originalName: file.originalName || file.name || file.fileName,
  };
};

/** Normalize admin/trainer section shape → student Introduction shape */
export const normalizeSectionForStudent = (sec) => {
  if (!sec) return null;

  const materials = [
    ...(sec.learningMaterialFile || []),
    ...(sec.learningMaterialFiles || []),
    ...(sec.savedMaterialFiles || []),
    ...(sec.materialFiles || []),
  ]
    .map(fileToPreviewObject)
    .filter(Boolean);

  const challenges = [
    ...(sec.codeChallengeFile || []),
    ...(sec.codeChallengeFiles || []),
    ...(sec.savedChallengeFiles || []),
    ...(sec.challengeFiles || []),
  ]
    .map(fileToPreviewObject)
    .filter(Boolean);

  const videos = sec.videoReferences || sec.videos || [];

  return {
    sectionName: sec.sectionName || sec.title || "Lesson",
    title: sec.sectionName || sec.title || "Lesson",
    lessonType: sec.lessonType,
    learningMaterialNotes: sec.learningMaterialNotes || sec.notes || "",
    learningMaterialFile: materials,
    codeChallengeInstructions: sec.codeChallengeInstructions || sec.challengeInstructions || "",
    codeChallengeFile: challenges,
    videoReferences: videos,
  };
};

function PreviewLargeCard({ course, lessonsCount }) {
  const thumb = getThumbnailUrl(course?.thumbnail);

  return (
    <div className="large-card premium-shadow student-preview-large-card">
      <div className="large-thumb-container">
        <ImageWithFallback
          src={thumb}
          alt={course?.courseName || "Course"}
          className="large-thumb"
          fallbackText={course?.courseName || "Course"}
        />
        <div className="large-badge">Student Preview</div>
      </div>

      <div className="large-content">
        <p className="large-title">{course?.courseName || "Untitled Course"}</p>
        <p className="large-batch-info">
          {(() => {
            const parts = [];
            const monthsNum = Number(course?.courseDurationMonths);
            if (!Number.isNaN(monthsNum) && monthsNum > 0) {
              parts.push(`${monthsNum} month${monthsNum === 1 ? "" : "s"}`);
            }
            const hoursNum = Number(course?.courseDuration);
            if (!Number.isNaN(hoursNum) && hoursNum > 0) {
              parts.push(`${hoursNum} hrs`);
            }
            return parts.length ? parts.join(" · ") : "Self-paced";
          })()}
          {" · "}
          {course?.modules?.length || 0} modules
        </p>

        <div className="large-progress-section">
          <div className="progress-info-row">
            <span className="progress-label">Course Progress</span>
            <span className="progress-value">0%</span>
          </div>
          <div className="large-progress-bar">
            <div className="large-progress-fill" style={{ width: "0%" }} />
          </div>
        </div>

        <div className="large-lessons-summary">
          <BiBook className="lesson-icon" />
          <span>
            <strong>0</strong> of {lessonsCount} Lessons Completed
          </span>
        </div>
      </div>
    </div>
  );
}

function PreviewCurriculum({ modules, onOpenLesson }) {
  const [expandedModuleIdx, setExpandedModuleIdx] = useState(0);

  if (!modules?.length) {
    return <p className="student-preview-empty">No modules available for this course yet.</p>;
  }

  return (
    <div className="course-curriculum-container">
      <p className="curriculum-main-title">Course Curriculum</p>

      <div className="curriculum-accordion">
        {modules.map((module, mIdx) => {
          const isExpanded = expandedModuleIdx === mIdx;
          const lessonCount = module.sections?.length || 0;

          return (
            <div key={module.id || mIdx} className={`module-accordion-item ${isExpanded ? "active" : ""}`}>
              <button
                type="button"
                className="module-header"
                onClick={() => setExpandedModuleIdx(isExpanded ? -1 : mIdx)}
                aria-expanded={isExpanded}
              >
                <div className="module-header-left">
                  <i className={`bi bi-chevron-down accordion-icon ${isExpanded ? "expanded" : ""}`} />
                  <span className="module-title">{module.moduleName || module.title || `Module ${mIdx + 1}`}</span>
                </div>
                <span className="module-meta">
                  {lessonCount} {lessonCount === 1 ? "Lesson" : "Lessons"}
                </span>
              </button>

              <div
                className="module-body"
                style={{
                  maxHeight: isExpanded ? "2000px" : "0",
                  opacity: isExpanded ? 1 : 0,
                }}
              >
                <div className="module-lessons-list">
                  {(module.sections || []).map((section, sIdx) => {
                    const sectionTitle = formatTopicLabel(
                      section.sectionName || section.title || `Lesson ${sIdx + 1}`,
                      mIdx,
                      sIdx
                    );
                    return (
                      <div key={section.id || sIdx} className="lesson-row">
                        <div className="lesson-number">{sIdx + 1}</div>
                        <div className="lesson-title">{sectionTitle}</div>
                        <div className="lesson-action">
                          {section.lessonType === "Coding Practice" && (
                            <button
                              type="button"
                              className="practice-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                window.open(import.meta.env.VITE_COMPILER_BASE_URL || "/", "_blank");
                              }}
                              style={{ marginRight: '10px' }}
                            >
                              <BiCodeAlt className="practice-icon" />
                              Practice
                            </button>
                          )}
                          <button
                            type="button"
                            className="open-btn"
                            onClick={() => onOpenLesson(section, module)}
                          >
                            Open
                          </button>
                        </div>
                      </div>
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

export default function StudentCoursePreviewView({ course }) {
  const [viewLesson, setViewLesson] = useState(null);
  const [activeModuleName, setActiveModuleName] = useState("");

  const lessonsCount = useMemo(
    () => course?.modules?.reduce((acc, mod) => acc + (mod.sections?.length || 0), 0) || 0,
    [course?.modules]
  );

  if (!course) return null;

  const courseName = course.courseName || "Untitled Course";
  const initial = courseName.charAt(0).toUpperCase();

  const openLesson = (section, module) => {
    setActiveModuleName(module.moduleName || module.title || "");
    setViewLesson(normalizeSectionForStudent(section));
  };

  return (
    <div className="student-mycourses-page student-course-preview-view">
      <div className="mycourses-layout">
        <aside className="mycourses-rail" aria-label="Course list">
          <nav className="rail-nav">
            <button type="button" className="rail-item active" aria-current="page">
              <span className="rail-icon">{initial}</span>
              <span className="rail-text">
                <span className="rail-item-title">{courseName}</span>
                <span className="rail-item-meta">
                  0% · 0/{lessonsCount} lessons
                </span>
              </span>
            </button>
          </nav>
        </aside>

        <div className="right-section">
          {viewLesson ? (
            <div className="lesson-content-view">
              <button
                type="button"
                className="jc-back-btn mb-4"
                onClick={() => {
                  setViewLesson(null);
                  setActiveModuleName("");
                }}
              >
                <div className="back-icon-circle">
                  <i className="bi bi-arrow-left" />
                </div>
                <span>Back to Course</span>
              </button>
              <Introduction
                sectionData={viewLesson}
                courseName={courseName}
                moduleName={activeModuleName}
              />
            </div>
          ) : (
            <>
              <PreviewLargeCard course={course} lessonsCount={lessonsCount} />
              <PreviewCurriculum modules={course.modules || []} onOpenLesson={openLesson} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
