import { openDialog } from "../components/common/Dialog/openDialog";

/**
 * Confirmation dialog. Name the action on the button ("Delete student"), not "Yes".
 * @returns {Promise<boolean>} true when the user confirms
 */
export async function confirmAction({
  title = "Continue?",
  text = "",
  tone = "info",
  icon,
  confirmButtonText = "Continue",
  cancelButtonText = "Cancel",
} = {}) {
  return openDialog({
    title,
    text,
    tone,
    icon,
    confirmText: confirmButtonText,
    cancelText: cancelButtonText,
  });
}
