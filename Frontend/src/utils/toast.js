import { toast } from "react-toastify";

const baseToastOptions = {
  position: "top-center",
  style: { zIndex: 2147483000 },
  pauseOnHover: true,
  pauseOnFocusLoss: true,
  closeOnClick: false,
  // Progress bar timing is CSS animation-based; OS "reduce motion"
  // forces animation-duration to ~0.01ms and closes toasts instantly.
  hideProgressBar: true,
  draggable: false,
};

const showWithTimer = (type, message, ms) => {
  const id = toast[type](message, {
    ...baseToastOptions,
    autoClose: false,
  });
  window.setTimeout(() => {
    toast.dismiss(id);
  }, ms);
  return id;
};

export const showSuccess = (message) => showWithTimer("success", message, 3500);

export const showError = (message) => showWithTimer("error", message, 8000);

export const showWarning = (message) => showWithTimer("warn", message, 5000);

export const showInfo = (message) => showWithTimer("info", message, 4000);
