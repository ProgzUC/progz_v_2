import { createElement as h } from "react";
import { toast } from "react-toastify";
import { plainMessage } from "./apiError";

const ICONS = {
  success: "bi-check-lg",
  error: "bi-exclamation-lg",
  warning: "bi-exclamation-triangle",
  info: "bi-info-lg",
};

const MAX_OPEN_ERRORS = 2;
let openErrors = [];

const show = (type, rawMessage, ms, { text, action } = {}) => {
  const message = plainMessage(rawMessage);
  const toastId = `${type}:${message}`;
  const content = ({ closeToast }) =>
    h(
      "div",
      { className: "pz-toast-copy" },
      h("b", null, message),
      text ? h("p", null, text) : null,
      action
        ? h(
            "button",
            {
              type: "button",
              className: "pz-link",
              onClick: () => {
                closeToast();
                action.onClick();
              },
            },
            action.label
          )
        : null
    );

  toast(content, {
    toastId,
    type,
    role: type === "error" ? "alert" : "status",
    icon: () => h("i", { className: `bi ${ICONS[type]}`, "aria-hidden": true }),
    // Timed here: the library ties autoClose to a CSS animation that
    // "reduce motion" settings shorten to nothing.
    autoClose: false,
  });

  if (ms) window.setTimeout(() => toast.dismiss(toastId), ms);
  return toastId;
};

export const showSuccess = (message, options) => show("success", message, 4000, options);

/** Errors stay until they are closed; only the newest few are kept on screen. */
export const showError = (message, options) => {
  const id = show("error", message, 0, options);
  openErrors = [...openErrors.filter((open) => open !== id && toast.isActive(open)), id];
  while (openErrors.length > MAX_OPEN_ERRORS) toast.dismiss(openErrors.shift());
  return id;
};

export const showWarning = (message, options) => show("warning", message, 7000, options);

export const showInfo = (message, options) => show("info", message, 5000, options);
