import { createRoot } from "react-dom/client";
import Dialog from "./Dialog";

/** Mounts a dialog on document.body and resolves with the user's answer. */
export function openDialog(props) {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let settled = false;

    const finish = (value) => {
      if (settled) return;
      settled = true;
      root.unmount();
      host.remove();
      resolve(value);
    };

    root.render(<Dialog {...props} onResult={finish} />);
  });
}
