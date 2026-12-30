import { confirmAction } from "./confirmAction";

export async function confirmDelete(title, text, confirmButtonText = "Delete") {
  return confirmAction({ title, text, tone: "danger", confirmButtonText });
}
