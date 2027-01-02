import React, { useEffect, useState } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { fetchPendingUser } from "../../../api/userApi";
import { getErrorMessage } from "../../../utils/apiError";
import "./UserDetailView.css";

const Field = ({ label, value, full = false }) => (
  <div className={`ud-field ${full ? "is-full" : ""}`}>
    <label>{label}</label>
    <p>{value || "—"}</p>
  </div>
);

const UserDetailView = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const pendingId = searchParams.get("id") || location.state?.user?._id || location.state?.user?.id;
  const [user, setUser] = useState(location.state?.user || null);
  const [error, setError] = useState(pendingId ? "" : "This registration is no longer available.");
  const [loading, setLoading] = useState(Boolean(pendingId));

  useEffect(() => {
    let cancelled = false;
    if (!pendingId) return undefined;

    fetchPendingUser(pendingId)
      .then((data) => {
        if (cancelled) return;
        setUser(data);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setUser(null);
        setError(getErrorMessage(err, "This registration is no longer available."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pendingId]);

  if (loading) {
    return (
      <div className="ud-page">
        <p>Loading registration details…</p>
      </div>
    );
  }

  if (!user || error) {
    return (
      <div className="ud-page">
        <button type="button" className="ud-back" onClick={() => navigate("/admin/approve-users")}>
          <i className="bi bi-arrow-left" aria-hidden="true" />
          Back
        </button>
        <p>{error || "This registration is no longer available."}</p>
      </div>
    );
  }

  const initials = String(user.name || "U")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "U";

  return (
    <div className="ud-page">
      <button type="button" className="ud-back" onClick={() => navigate("/admin/approve-users")}>
        <i className="bi bi-arrow-left" aria-hidden="true" />
        Back
      </button>

      <div className="ud-shell">
        <header className="ud-hero">
          <div className="ud-avatar" aria-hidden="true">
            {initials}
          </div>
          <div>
            <p className="ud-kicker">Pending approval</p>
            <h1>{user.name || "User"}</h1>
            <p className="ud-email">{user.email || "—"}</p>
          </div>
        </header>

        <section className="ud-card">
          <h2>Personal details</h2>
          <div className="ud-grid">
            <Field label="Name" value={user.name} />
            <Field label="Email" value={user.email} />
            <Field label="Phone" value={user.phone} />
            <Field label="Alternate phone" value={user.alternatePhone || user.altPhone} />
            <Field label="Date of birth" value={user.dob} />
            <Field label="Gender" value={user.gender} />
            <Field label="Address" value={user.address} full />
          </div>
        </section>

        <section className="ud-card">
          <h2>Role</h2>
          <div className="ud-grid">
            <Field label="Requested role" value={user.role} />
            {user.requestedByName ? <Field label="Added by trainer" value={user.requestedByName} /> : null}
            {user.requestedBatchName ? <Field label="Requested batch" value={user.requestedBatchName} /> : null}
          </div>
        </section>

        <section className="ud-card">
          <h2>Education & employment</h2>
          <div className="ud-grid">
            <Field label="Education" value={user.education} />
            <Field label="Profession" value={user.profession} />
            <Field label="Experience" value={user.experience} />
            <Field label="Employment status" value={user.employmentStatus} />
            <Field label="University / school" value={user.university} full />
            <Field label="Skills" value={user.skills} full />
          </div>
        </section>

        <section className="ud-card">
          <h2>Zen course details</h2>
          <div className="ud-grid">
            <Field label="Zen course name" value={user.zenCourseName} />
            <Field label="Zen course type" value={user.zenCourseType} />
          </div>
        </section>
      </div>
    </div>
  );
};

export default UserDetailView;
