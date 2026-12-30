import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import AuthLayout from "../AuthLayout";
import PasswordField from "../PasswordField";
import TextField from "../TextField";
import { login, forgotPassword } from "../../api/authApi";
import { showError, showSuccess } from "../../utils/toast";

const safeNextPath = (value) => {
  if (!value || typeof value !== "string") return null;
  const next = value.trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
};

const pathLooksLikeMeetAddon = (value) =>
  typeof value === "string" && value.startsWith("/meet-addon");

const homeForRole = (role) => {
  const normalized = String(role || "").toLowerCase();
  if (normalized === "admin") return "/admin";
  if (normalized === "trainer" || normalized === "instructor") return "/trainer-dashboard/";
  if (normalized === "student") return "/student-dashboard/";
  return null;
};

const SignIn = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Google Meet add-on iframe must never show the full marketing login page
  useEffect(() => {
    if (window.self !== window.top) {
      navigate("/meet-addon", { replace: true });
    }
  }, [navigate]);

  // Views: 'login' | 'forgot'
  const [view, setView] = useState("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});

  const [forgotEmail, setForgotEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const validateLogin = () => {
    const next = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      next.email = "Enter your email.";
    } else if (!emailRegex.test(trimmedEmail)) {
      next.email = "Enter a full email, like name@example.com";
    }

    if (!password) {
      next.password = "Enter your password.";
    } else if (password.length < 6) {
      next.password = "This password is too short. Check it and try again.";
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!validateLogin()) return;

    setLoading(true);

    try {
      const data = await login({ email: email.trim(), password }, rememberMe);
      const role = data.role ?? data.user?.role ?? data?.data?.user?.role ?? data?.data?.role;
      const home = homeForRole(role);
      if (!home) {
        const msg = "This account has no role yet. Ask your admin.";
        setFormError(msg);
        showError(msg);
        return;
      }

      const requested = safeNextPath(searchParams.get("next"));
      const inMeetAddonFrame =
        window.self !== window.top || pathLooksLikeMeetAddon(requested);
      let destination = home;
      if (inMeetAddonFrame || requested?.startsWith("/meet-addon")) {
        destination = requested?.startsWith("/meet-addon") ? requested : "/meet-addon";
      } else if (
        requested?.startsWith(home.replace(/\/$/, "")) ||
        requested === home
      ) {
        destination = requested;
      }

      setFormError("");
      showSuccess("You are logged in");
      navigate(destination);
    } catch (err) {
      const msg = err.message || "Invalid email or password";
      setFormError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});

    if (!forgotEmail.trim()) {
      setFieldErrors({ forgotEmail: "Enter your email." });
      return;
    }
    if (!emailRegex.test(forgotEmail.trim())) {
      setFieldErrors({ forgotEmail: "Enter a full email, like name@example.com" });
      return;
    }

    setLoading(true);
    try {
      const res = await forgotPassword({ email: forgotEmail });
      showSuccess(res.msg || `Password reset link has been sent to ${forgotEmail}.`);
      setView("login");
    } catch (err) {
      showError(err.message || "Couldn't send the reset link. Try again.");
    } finally {
      setLoading(false);
    }
  };

  if (view === "forgot") {
    return (
      <AuthLayout key="forgot" title="Reset your password" subtitle="We will email you a link to set a new one.">
        <form onSubmit={handleForgotSubmit} className="auth-form" noValidate>
          <TextField
            id="forgot-email"
            label="Email"
            type="email"
            name="email"
            placeholder="name@example.com"
            autoComplete="email"
            value={forgotEmail}
            onChange={(e) => {
              setForgotEmail(e.target.value);
              if (fieldErrors.forgotEmail) setFieldErrors((prev) => ({ ...prev, forgotEmail: "" }));
            }}
            error={fieldErrors.forgotEmail}
          />
          <button className="pz-btn is-primary" type="submit" disabled={loading}>
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>
        <p className="auth-foot">
          Remembered it?{" "}
          <button type="button" className="pz-link" onClick={() => setView("login")}>
            Back to log in
          </button>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout key="login" title="Log in to ProgZ" subtitle="Use the email your academy gave you.">
      <form onSubmit={handleLogin} className="auth-form" noValidate>
        <TextField
          id="login-email"
          label="Email"
          type="email"
          placeholder="name@example.com"
          autoComplete="username"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (formError) setFormError("");
            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: "" }));
          }}
          error={fieldErrors.email}
        />
        <PasswordField
          id="login-password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (formError) setFormError("");
            if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
          }}
          error={fieldErrors.password}
        />
        <div className="auth-row">
          <label className="auth-check">
            <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
            Remember me
          </label>
          <button type="button" className="pz-link" onClick={() => setView("forgot")}>
            Forgot password?
          </button>
        </div>
        {formError ? (
          <div className="auth-alert" role="alert">
            {formError}
          </div>
        ) : null}
        <button className="pz-btn is-primary" type="submit" disabled={loading}>
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>
      <p className="auth-foot">
        New here?{" "}
        <Link to="/signup" className="pz-link">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
};

export default SignIn;
