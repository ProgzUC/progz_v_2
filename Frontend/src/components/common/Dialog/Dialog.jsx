import { useCallback, useId, useRef, useState } from "react";
import { useFocusTrap } from "../../../hooks/useFocusTrap";
import "./Dialog.css";

const TONE_ICONS = {
  danger: "bi-trash3",
  warning: "bi-exclamation-triangle",
  info: "bi-question-circle",
};

/**
 * Modal dialog used for confirmations and one-field prompts.
 * Centred on tablet and desktop, bottom sheet on phones.
 */
export default function Dialog({
  title,
  text,
  tone = "info",
  icon,
  confirmText,
  cancelText = "Cancel",
  input = null,
  onResult,
}) {
  const titleId = useId();
  const textId = useId();
  const errorId = useId();
  const pressedOnBackdrop = useRef(false);
  const [value, setValue] = useState(input?.value || "");
  const [error, setError] = useState("");
  const cancel = useCallback(() => onResult(input ? null : false), [onResult, input]);
  const trapRef = useFocusTrap(true, cancel);

  const submit = (event) => {
    event.preventDefault();
    if (!input) {
      onResult(true);
      return;
    }
    const trimmed = value.trim();
    const message = !trimmed ? "Fill in this field to continue." : input.validate?.(trimmed);
    if (message) {
      setError(message);
      return;
    }
    onResult(trimmed);
  };

  return (
    <div
      className="pz-dialog-backdrop"
      onMouseDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOnBackdrop.current && event.target === event.currentTarget) cancel();
      }}
    >
      <form
        ref={trapRef}
        className="pz-dialog"
        role={input ? "dialog" : "alertdialog"}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={text ? textId : undefined}
        onSubmit={submit}
        noValidate
      >
        {!input ? (
          <span className={`pz-dialog-icon is-${tone}`} aria-hidden="true">
            <i className={`bi ${icon || TONE_ICONS[tone]}`} />
          </span>
        ) : null}
        <h2 id={titleId}>{title}</h2>
        {text ? <p id={textId}>{text}</p> : null}

        {input ? (
          <label className="pz-field">
            <span>{input.label || "Value"}</span>
            <input
              type={input.type === "url" ? "url" : "text"}
              placeholder={input.placeholder}
              value={value}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError("");
              }}
            />
            {error ? (
              <small className="pz-field-error" id={errorId} role="alert">
                <i className="bi bi-exclamation-circle" aria-hidden="true" /> {error}
              </small>
            ) : null}
          </label>
        ) : null}

        <div className="pz-dialog-actions">
          <button type="button" className="pz-btn" onClick={cancel}>
            {cancelText}
          </button>
          <button
            type="submit"
            className={`pz-btn ${tone === "danger" ? "is-danger" : "is-primary"}`}
          >
            {confirmText}
          </button>
        </div>
      </form>
    </div>
  );
}
