import { createPortal } from "react-dom";
import { ToastContainer } from "react-toastify";

/**
 * Mount toast UI on document.body so alerts are never trapped under
 * admin layout / modals / stacking contexts inside #root.
 */
export default function ToastHost() {
  if (typeof document === "undefined") return null;

  return createPortal(
    <ToastContainer
      position="top-center"
      newestOnTop
      closeOnClick={false}
      pauseOnHover
      pauseOnFocusLoss
      draggable={false}
      hideProgressBar
      theme="colored"
      limit={4}
      autoClose={false}
      style={{ zIndex: 2147483000 }}
      toastStyle={{ zIndex: 2147483000 }}
    />,
    document.body
  );
}
