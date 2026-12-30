import { useEffect, useRef } from "react";

/** Copies each column title onto its cells, so phone styles can show rows as labelled cards. */
function labelTables(root) {
  root.querySelectorAll("table[class]").forEach((table) => {
    const titles = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    if (!titles.length) return;
    table.dataset.cards = "";
    table.querySelectorAll("tbody > tr").forEach((row) => {
      [...row.cells].forEach((cell, index) => {
        const title = cell.colSpan > 1 ? "" : titles[index] || "";
        if (cell.dataset.l !== title) cell.dataset.l = title;
      });
    });
  });
}

/** Attach the returned ref to the element that holds the tables. */
export function useTableLabels() {
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => labelTables(root));
    };
    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return ref;
}
