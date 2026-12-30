import React from "react";
import { COURSE_BUILDER_STEPS, getStepMeta } from "./courseBuilderSteps";
import "./CourseBuilder.css";

export default function CourseBuilderShell({
  activeStep,
  onStepChange,
  courseName,
  children,
  footer,
  headerActions,
}) {
  const stepMeta = getStepMeta(activeStep);

  return (
    <div className="pz-frame course-builder-page">
      <div className="course-builder-layout">
        <aside className="course-builder-sidebar" aria-label="Course builder steps">
          <div className="sidebar-course-title" title={courseName ? `${courseName} • Course Editor` : "Course Editor"}>
            Course Editor
          </div>

          <nav className="course-builder-rail-nav">
            {COURSE_BUILDER_STEPS.map((step) => (
              <button
                key={step.id}
                type="button"
                className={`sidebar-step ${activeStep === step.id ? "active" : ""}`}
                onClick={() => onStepChange(step.id)}
                title={step.label}
              >
                <span className="sidebar-step-icon">
                  <i className={`bi ${step.icon}`} />
                </span>
                <span className="sidebar-step-text">{step.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <main className="course-builder-main">
          <header className="step-header">
            <div>
              <h2>{stepMeta.label}</h2>
              {stepMeta.subtitle && <p>{stepMeta.subtitle}</p>}
            </div>
            {headerActions ? <div className="step-header-actions">{headerActions}</div> : null}
          </header>

          <div className="step-content">
            {children}
            {footer}
          </div>
        </main>
      </div>
    </div>
  );
}
