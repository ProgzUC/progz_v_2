import { toast } from "react-toastify";

const baseToastOptions = {
  position: "top-center",
  style: { zIndex: 2147483000 },
};

export const showSuccess = (message) =>
  toast.success(message, { ...baseToastOptions, autoClose: 3000 });

export const showError = (message) =>
  toast.error(message, { ...baseToastOptions, autoClose: 4500 });

export const showWarning = (message) =>
  toast.warn(message, { ...baseToastOptions, autoClose: 4000 });

export const showInfo = (message) =>
  toast.info(message, { ...baseToastOptions, autoClose: 3000 });
