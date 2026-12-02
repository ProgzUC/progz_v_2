import { toast } from "react-toastify";

const baseToastOptions = {
  position: "top-center",
  style: { zIndex: 2147483000 },
  pauseOnHover: true,
  pauseOnFocusLoss: true,
};

export const showSuccess = (message) =>
  toast.success(message, { ...baseToastOptions, autoClose: 3500, closeOnClick: true });

export const showError = (message) =>
  toast.error(message, {
    ...baseToastOptions,
    // Keep auth/API errors on screen long enough to read
    autoClose: 8000,
    closeOnClick: false,
  });

export const showWarning = (message) =>
  toast.warn(message, { ...baseToastOptions, autoClose: 5000, closeOnClick: true });

export const showInfo = (message) =>
  toast.info(message, { ...baseToastOptions, autoClose: 4000, closeOnClick: true });
