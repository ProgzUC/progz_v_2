import React, { useState } from "react";
import "./InstructorPreview.css";
import { useLocation, useNavigate } from "react-router-dom";
import { useUpdateUser } from "../../../hooks/useAdminUsers";
import { showError, showSuccess } from "../../../utils/toast";

/** Must stay outside the page component — inner Field remounts inputs every keystroke. */
const Field = ({ label, required, editing, error, children, full = false }) => (
  <div className={`ip-field ${full ? "is-full" : ""}`}>
    <label>
      {label}
      {required && editing ? <span className="ip-req">*</span> : null}
    </label>
    {children}
    {error ? <span className="ip-error">{error}</span> : null}
  </div>
);

/** Normalize DOB strings (DD/MM/YYYY, ISO, Date) to yyyy-mm-dd for <input type="date">. */
const toDateInputValue = (dob) => {
  if (!dob) return "";
  const s = String(dob).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const dd = String(parsed.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  return "";
};

const InstructorPreview = ({ instructor, onCancel }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const instructorFromState = location.state?.instructor;

  const mapToFormData = (data) => {
    if (!data) return {};
    const {
      password: _password,
      confirmPassword: _confirmPassword,
      newPassword: _newPassword,
      ...rest
    } = data;
    return {
      ...rest,
      password: "",
      confirmPassword: "",
      dob: toDateInputValue(data.dob),
      qualification: data.education || data.qualification || "",
    };
  };

  const initialData = mapToFormData(instructor || instructorFromState || {});
  const initialEditMode = location.state?.initialEditMode || false;
  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [formData, setFormData] = useState(initialData);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { mutate: updateUser } = useUpdateUser();

  const isInstructorRole = (role) => {
    const r = String(role || "").toLowerCase();
    return r === "trainer" || r === "instructor";
  };

  const initials = String(formData.name || "I")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "I";

  const handleCancel = () => {
    if (isEditing) {
      setIsEditing(false);
      setFormData(mapToFormData(instructor || instructorFromState || {}));
      setErrors({});
      setShowPassword(false);
      setShowConfirmPassword(false);
    } else if (onCancel) {
      onCancel();
    } else {
      navigate(-1);
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name?.trim()) newErrors.name = "Full Name is required";
    if (!formData.email?.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }
    if (formData.password) {
      if (formData.password.length < 8) {
        newErrors.password = "Password must be at least 8 characters";
      }
      if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match";
      }
    }
    if (
      formData.phone?.trim() &&
      !/^\+?\d{10,15}$/.test(formData.phone.replace(/[\s-]/g, ""))
    ) {
      newErrors.phone = "Invalid phone number";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const payload = {
      ...formData,
      education: formData.qualification,
    };
    delete payload.qualification;
    delete payload.confirmPassword;
    delete payload.newPassword;
    if (String(payload.password || "").trim()) {
      payload.password = String(payload.password).trim();
    } else {
      delete payload.password;
    }

    updateUser(
      { id: formData._id || formData.id, data: payload },
      {
        onSuccess: () => {
          const becameStudent = String(payload.role || "").toLowerCase() === "student";
          showSuccess(
            becameStudent
              ? "User updated and role changed to Student"
              : "Instructor details updated successfully"
          );
          if (becameStudent) navigate("/admin/students");
          else {
            setIsEditing(false);
            setFormData((prev) => ({ ...prev, password: "", confirmPassword: "" }));
            setShowPassword(false);
            setShowConfirmPassword(false);
          }
        },
        onError: (err) => {
          showError(err.response?.data?.msg || "Failed to update instructor");
        },
      }
    );
  };

  return (
    <div className="ip-page">
      <button type="button" className="ip-back" onClick={handleCancel}>
        <i className="bi bi-arrow-left" aria-hidden="true" />
        Back
      </button>

      <div className="ip-shell">
        <header className="ip-hero">
          <div className="ip-hero-main">
            <div className="ip-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="ip-hero-copy">
              <p className="ip-kicker">{isEditing ? "Editing instructor" : "Instructor profile"}</p>
              <h1>{formData.name || "Instructor"}</h1>
              <p className="ip-email">{formData.email || "—"}</p>
            </div>
          </div>
          <div className="ip-hero-actions">
            {!isEditing ? (
              <button type="button" className="ip-btn ip-btn-primary" onClick={() => setIsEditing(true)}>
                <i className="bi bi-pencil" aria-hidden="true" />
                Edit
              </button>
            ) : (
              <>
                <button type="button" className="ip-btn ip-btn-ghost" onClick={handleCancel}>
                  Cancel
                </button>
                <button type="button" className="ip-btn ip-btn-primary" onClick={handleSave}>
                  Save changes
                </button>
              </>
            )}
          </div>
        </header>

        <section className="ip-card">
          <h2>Personal details</h2>
          <div className="ip-grid">
            <Field editing={isEditing} label="Full name" required error={errors.name}>
              <input
                type="text"
                value={formData.name || ""}
                readOnly={!isEditing}
                className={`ip-input ${isEditing ? "is-edit" : ""} ${errors.name ? "is-error" : ""}`}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  if (errors.name) setErrors({ ...errors, name: null });
                }}
              />
            </Field>
            <Field editing={isEditing} label="Email" required error={errors.email}>
              <input
                type="email"
                value={formData.email || ""}
                readOnly={!isEditing}
                className={`ip-input ${isEditing ? "is-edit" : ""} ${errors.email ? "is-error" : ""}`}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  if (errors.email) setErrors({ ...errors, email: null });
                }}
              />
            </Field>
            {isEditing ? (
              <>
                <Field editing={isEditing} label="New password" error={errors.password}>
                  <div className="ip-password-wrap">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={formData.password || ""}
                      placeholder="Leave blank to keep current"
                      autoComplete="new-password"
                      name="instructor-new-password"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      className={`ip-input is-edit ${errors.password ? "is-error" : ""}`}
                      onChange={(e) => {
                        setFormData({ ...formData, password: e.target.value });
                        if (errors.password) setErrors({ ...errors, password: null });
                      }}
                    />
                    <button
                      type="button"
                      className="ip-password-toggle"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true" />
                    </button>
                  </div>
                </Field>
                <Field editing={isEditing} label="Confirm password" error={errors.confirmPassword}>
                  <div className="ip-password-wrap">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.confirmPassword || ""}
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      name="instructor-confirm-password"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      className={`ip-input is-edit ${errors.confirmPassword ? "is-error" : ""}`}
                      onChange={(e) => {
                        setFormData({ ...formData, confirmPassword: e.target.value });
                        if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: null });
                      }}
                    />
                    <button
                      type="button"
                      className="ip-password-toggle"
                      aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowConfirmPassword((v) => !v)}
                    >
                      <i className={`bi ${showConfirmPassword ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true" />
                    </button>
                  </div>
                </Field>
              </>
            ) : null}
            <Field editing={isEditing} label="Phone" error={errors.phone}>
              <input
                type="text"
                value={formData.phone || ""}
                readOnly={!isEditing}
                className={`ip-input ${isEditing ? "is-edit" : ""} ${errors.phone ? "is-error" : ""}`}
                onChange={(e) => {
                  setFormData({ ...formData, phone: e.target.value });
                  if (errors.phone) setErrors({ ...errors, phone: null });
                }}
              />
            </Field>
            <Field editing={isEditing} label="Date of birth">
              <input
                type="date"
                value={toDateInputValue(formData.dob)}
                disabled={!isEditing}
                max={new Date().toISOString().slice(0, 10)}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
              />
            </Field>
            <Field editing={isEditing} label="Gender">
              <input
                type="text"
                value={formData.gender || ""}
                readOnly={!isEditing}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
              />
            </Field>
            <Field editing={isEditing} label="Alternate phone">
              <input
                type="text"
                value={formData.altPhone || ""}
                readOnly={!isEditing}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                onChange={(e) => setFormData({ ...formData, altPhone: e.target.value })}
              />
            </Field>
            <Field editing={isEditing} label="Address" full>
              <textarea
                className={`ip-input ip-textarea ${isEditing ? "is-edit" : ""}`}
                readOnly={!isEditing}
                value={formData.address || ""}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                rows={3}
              />
            </Field>
          </div>
        </section>

        <section className="ip-card">
          <h2>Role</h2>
          <div className="ip-role-row">
            <button
              type="button"
              className={`ip-role ${isInstructorRole(formData.role) ? "is-active" : ""}`}
              disabled={!isEditing}
              onClick={() => setFormData({ ...formData, role: "trainer" })}
            >
              Instructor
            </button>
            <button
              type="button"
              className={`ip-role ${String(formData.role || "").toLowerCase() === "student" ? "is-active" : ""}`}
              disabled={!isEditing}
              onClick={() => setFormData({ ...formData, role: "student" })}
            >
              Student
            </button>
          </div>
        </section>

        <section className="ip-card">
          <h2>Education & employment</h2>
          <div className="ip-grid">
            <Field editing={isEditing} label="Education">
              <input
                type="text"
                value={formData.education || ""}
                onChange={(e) => setFormData({ ...formData, education: e.target.value })}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                readOnly={!isEditing}
              />
            </Field>
            <Field editing={isEditing} label="Profession">
              <input
                type="text"
                value={formData.profession || ""}
                onChange={(e) => setFormData({ ...formData, profession: e.target.value })}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                readOnly={!isEditing}
              />
            </Field>
            <Field editing={isEditing} label="Experience">
              <input
                type="text"
                value={formData.experience || ""}
                onChange={(e) => setFormData({ ...formData, experience: e.target.value })}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                readOnly={!isEditing}
              />
            </Field>
            <Field editing={isEditing} label="Employment status">
              <input
                type="text"
                value={formData.employmentStatus || ""}
                onChange={(e) => setFormData({ ...formData, employmentStatus: e.target.value })}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                readOnly={!isEditing}
              />
            </Field>
            <Field editing={isEditing} label="University / school" full>
              <input
                type="text"
                value={formData.university || ""}
                onChange={(e) => setFormData({ ...formData, university: e.target.value })}
                className={`ip-input ${isEditing ? "is-edit" : ""}`}
                readOnly={!isEditing}
              />
            </Field>
            <Field editing={isEditing} label="Skills" full>
              <textarea
                className={`ip-input ip-textarea ${isEditing ? "is-edit" : ""}`}
                value={formData.skills || ""}
                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                readOnly={!isEditing}
                rows={3}
              />
            </Field>
          </div>
        </section>

        {isEditing ? (
          <div className="ip-sticky-actions">
            <button type="button" className="ip-btn ip-btn-ghost" onClick={handleCancel}>
              Cancel
            </button>
            <button type="button" className="ip-btn ip-btn-primary" onClick={handleSave}>
              Save changes
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default InstructorPreview;
