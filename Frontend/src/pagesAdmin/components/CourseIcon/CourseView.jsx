import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { FaBook } from "react-icons/fa";
import { BiChevronRight, BiChevronLeft } from "react-icons/bi";
import "./CourseView.css";
import RichTextContent from "../../../components/common/RichTextEditor/RichTextContent";
import { hasMeaningfulHtml } from "../../../components/common/RichTextEditor/richTextUtils";
import SectionDetails from "../../../components/common/CourseCurriculum/SectionDetails";
import CoursePreviewModal from "../../../components/common/CoursePreviewModal/CoursePreviewModal";
import ModuleNavigator from "../../../components/common/ModuleNavigator/ModuleNavigator";

import { useCourse } from "../../../hooks/useCourses";
import Loader from "../../../components/common/Loader/Loader";

const CourseView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [selectedModule, setSelectedModule] = useState(0);
  const [expandedSection, setExpandedSection] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  const { data: course, isLoading, isError, error } = useCourse(id);

  if (isLoading) return <Loader />;
  if (isError) return <div className="error-state">Error: {error?.message}</div>;
  if (!course) return <div className="error-state">Course not found</div>;

  const backToSections = () => {
    setExpandedSection(null);
  };

  const lessonsCount = course.modules?.reduce((acc, mod) => acc + (mod.sections?.length || 0), 0) || 0;
  const thumbnailUrl = course.thumbnail?.url || null;
  const modules = course.modules || [];
  const selectedIndex = modules[selectedModule] ? selectedModule : 0;
  const activeModule = modules[selectedIndex] || null;
  const activeSection =
    expandedSection !== null && activeModule ? activeModule.sections?.[expandedSection] : null;

  return (
    <div className="pz-frame course-view-page">
      <div className="cv-shell">
        <button type="button" className="cv-back-link" onClick={() => navigate(-1)}>
          <BiChevronLeft aria-hidden="true" />
          Back to courses
        </button>

        <header className="cv-hero-card">
          <div
            className={`cv-hero-banner${thumbnailUrl ? " has-thumbnail" : ""}`}
            style={
              thumbnailUrl
                ? {
                    backgroundImage: `linear-gradient(90deg, rgba(15,61,46,0.72) 0%, rgba(5,150,105,0.45) 100%), url(${thumbnailUrl})`,
                  }
                : undefined
            }
          >
            <span className="cv-header-id">Course ID: {course.courseId}</span>
          </div>

          <div className="cv-hero-main">
            <div className="cv-hero-left">
              <div className="cv-icon-circle">
                {thumbnailUrl ? (
                  <img src={thumbnailUrl} alt="" className="cv-icon-thumb" />
                ) : (
                  <FaBook className="cv-book-icon" />
                )}
              </div>

              <div className="cv-title-block">
                <h1>{course.courseName}</h1>
                <div className="cv-meta-row">
                  <span className="cv-lessons">{lessonsCount} lessons</span>
                  <span className="cv-meta-dot" aria-hidden="true" />
                  <span className="cv-lessons">
                    {course.modules?.length || 0} modules
                  </span>
                </div>
              </div>
            </div>

            <div className="cv-header-actions">
              <button type="button" className="cv-preview-btn" onClick={() => setShowPreview(true)}>
                Preview
              </button>
              <button
                type="button"
                className="cv-edit-btn"
                onClick={() => navigate(`/admin/edit-course/${id}`)}
              >
                Edit
              </button>
            </div>
          </div>
        </header>

        <section className="cv-panel">
          <h2 className="cv-panel-title">Course description</h2>
          <div className="cv-description-box">
            {hasMeaningfulHtml(course.courseDescription) ? (
              <RichTextContent html={course.courseDescription} />
            ) : (
              <span className="cv-detail-empty">No description available.</span>
            )}
          </div>
        </section>

        <section className="cv-panel">
          <div className="cv-column-header">
            <h2 className="cv-panel-title">Curriculum</h2>
            <button type="button" className="cv-preview-link" onClick={() => setShowPreview(true)}>
              Full preview
            </button>
          </div>

          {modules.length === 0 && (
            <div className="cv-empty-state">No modules found</div>
          )}

          {modules.length > 0 && expandedSection === null && activeModule && (
            <div className="cv-drill-panel">
              <ModuleNavigator
                modules={modules}
                activeIndex={selectedIndex}
                onSelect={(index) => {
                  setSelectedModule(index);
                  setExpandedSection(null);
                }}
              />

              <div className="cv-active-topic">
                <span className="cv-module-index">{String(selectedIndex + 1).padStart(2, "0")}</span>
                <div className="cv-module-toggle-text">
                  <span className="cv-module-title">{activeModule.title}</span>
                  <span className="cv-module-meta">
                    {activeModule.sections?.length || 0} section
                    {(activeModule.sections?.length || 0) === 1 ? "" : "s"}
                  </span>
                </div>
              </div>

              {activeModule.sections && activeModule.sections.length > 0 ? (
                <div className="cv-drill-list">
                  {activeModule.sections.map((sec, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="cv-section-toggle"
                      onClick={() => setExpandedSection(idx)}
                    >
                      <span>{sec.sectionName}</span>
                      <BiChevronRight className="cv-list-icon" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="cv-empty-state">No sections in this module</div>
              )}
            </div>
          )}

          {expandedSection !== null && activeSection && (
            <div className="cv-drill-panel">
              <button type="button" className="cv-drill-back" onClick={backToSections}>
                <BiChevronLeft /> {activeModule?.title || "Sections"}
              </button>

              <div className="cv-section-card open">
                <div className="cv-section-toggle active">
                  <span>{activeSection.sectionName}</span>
                </div>
                <div className="cv-section-details">
                  <SectionDetails sec={activeSection} />
                </div>
              </div>
            </div>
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
