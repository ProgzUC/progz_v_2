import { useState } from "react";

const PasswordField = ({ label, error, id, ...input }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="pz-field">
      <label htmlFor={id}>
        <span>{label}</span>
      </label>
      <div className="auth-password">
        <input
          id={id}
          type={show ? "text" : "password"}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...input}
        />
        <button
          type="button"
          className="pz-icon-btn"
          onClick={() => setShow((value) => !value)}
          aria-label={show ? "Hide password" : "Show password"}
        >
          <i className={`bi ${show ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <span className="pz-field-error" id={`${id}-error`}>
          {error}
        </span>
      ) : null}
    </div>
  );
};

export default PasswordField;
