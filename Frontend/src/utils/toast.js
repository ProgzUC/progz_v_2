import { toast } from "react-toastify";

const baseToastOptions = {
  position: "top-right",
  // Stay above modals/overlays (e.g. course title modal at z-index 10000)
  style: { zIndex: 200000 },
};

export const showSuccess = (message) =>
  toast.success(message, { ...baseToastOptions, autoClose: 2500 });

export const showError = (message) =>
  toast.error(message, { ...baseToastOptions, autoClose: 3500 });

export const showWarning = (message) =>
  toast.warn(message, { ...baseToastOptions, autoClose: 3000 });

export const showInfo = (message) =>
  toast.info(message, { ...baseToastOptions, autoClose: 2500 });
