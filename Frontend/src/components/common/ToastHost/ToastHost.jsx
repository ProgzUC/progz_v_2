import { createPortal } from "react-dom";
import { ToastContainer } from "react-toastify";
import "./ToastHost.css";

/**
 * Mount toast UI on document.body so alerts are never trapped under
 * admin layout / modals / stacking contexts inside #root.
 */
export default function ToastHost() {
  if (typeof document === "undefined") return null;

  return createPortal(
    <ToastContainer
      position="top-right"
      newestOnTop
      closeOnClick={false}
      pauseOnHover
      pauseOnFocusLoss
      draggable={false}
      hideProgressBar
      theme="light"
      limit={4}
      autoClose={false}
    />,
    document.body
  );
}
