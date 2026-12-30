import { openDialog } from "../components/common/Dialog/openDialog";

/**
 * Dialog with one text field.
 * @returns {Promise<string|null>} entered value, or null if cancelled
 */
export async function promptInput({
  title = "Enter value",
  inputLabel = "",
  placeholder = "",
  confirmText = "Add",
  cancelText = "Cancel",
  inputValue = "",
  inputType = "url",
  validate,
} = {}) {
  return openDialog({
    title,
    confirmText,
    cancelText,
    input: { label: inputLabel, placeholder, value: inputValue, type: inputType, validate },
  });
}
