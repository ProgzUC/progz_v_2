import React, { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import AuthLayout from "../AuthLayout";
import { verifyMagicLogin } from "../../api/authApi";
import { showError, showSuccess } from "../../utils/toast";

const MagicLogin = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState("loading"); // loading | success | error

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!token) {
        setStatus("error");
        showError("This login link is incomplete. Ask for a new one.");
        return;
      }

      try {
        const data = await verifyMagicLogin(token, true);
        if (cancelled) return;

        setStatus("success");
        showSuccess("You are logged in");
        const role = String(data.role ?? data.user?.role ?? "").toLowerCase();

        setTimeout(() => {
          if (role === "admin") navigate("/admin", { replace: true });
          else if (role === "trainer" || role === "instructor") {
            navigate("/trainer-dashboard/", { replace: true });
          } else {
            navigate("/student-dashboard/", { replace: true });
          }
        }, 600);
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        showError(err.message || "This login link is invalid or has expired.");
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [token, navigate]);

  if (status === "error") {
    return (
      <AuthLayout
        title="This link has expired"
        subtitle="Log in with your email and password, or ask your academy for a new link."
      >
        <Link to="/login" className="pz-btn is-primary">
          Go to log in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={status === "success" ? "You're in" : "Logging you in…"}
      subtitle={status === "success" ? "Opening your dashboard…" : "Checking your secure link. This takes a moment."}
    />
  );
};

export default MagicLogin;
