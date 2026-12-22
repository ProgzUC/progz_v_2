import React from "react";
import { useNavigate } from "react-router-dom";

export default function StudentSectionPlaceholder({
  icon = "bi-stars",
  title,
  description,
  actionLabel,
  actionTo,
}) {
  const navigate = useNavigate();

  return (
    <div className="student-container" style={{ paddingTop: "32px", paddingBottom: "48px" }}>
      <div
        className="student-card"
        style={{
          maxWidth: "680px",
          margin: "0 auto",
          textAlign: "center",
          padding: "40px 28px",
        }}
      >
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "16px",
            background: "var(--color-primary-light)",
            color: "var(--color-primary)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "24px",
            marginBottom: "16px",
          }}
        >
          <i className={`bi ${icon}`} aria-hidden="true"></i>
        </div>
        <h2 style={{ margin: "0 0 8px", color: "var(--color-text)" }}>{title}</h2>
        <p style={{ margin: "0 0 24px", color: "var(--color-text-secondary)", lineHeight: 1.6 }}>
          {description}
        </p>
        {actionLabel && actionTo ? (
          <button
            type="button"
            className="student-btn-primary"
            onClick={() => navigate(actionTo)}
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
