import { useCallback, useRef } from "react";

const INTERACTIVE_SELECTOR =
  'button, a, input, label, select, textarea, [role="button"], [contenteditable="true"]';

const DOUBLE_TAP_MS = 350;

export const isInteractiveTableTarget = (target) =>
  Boolean(target?.closest?.(INTERACTIVE_SELECTOR));

/**
 * Double-click (desktop) or double-tap (touch) anywhere on a table row
 * to enter / toggle multi-select. Ignores action buttons, links, and inputs.
 */
export function useTableRowSelect(onSelectRow) {
  const lastTapRef = useRef({ id: null, time: 0 });

  const selectRow = useCallback(
    (event, rowId) => {
      if (!rowId) return;
      if (isInteractiveTableTarget(event?.target)) return;
      event?.preventDefault?.();
      onSelectRow(rowId);
    },
    [onSelectRow]
  );

  return useCallback(
    (rowId) => ({
      onDoubleClick: (event) => selectRow(event, rowId),
      onPointerUp: (event) => {
        if (event.pointerType === "mouse") return;
        if (isInteractiveTableTarget(event.target)) return;
        const now = Date.now();
        const last = lastTapRef.current;
        const id = String(rowId);
        if (last.id === id && now - last.time <= DOUBLE_TAP_MS) {
          lastTapRef.current = { id: null, time: 0 };
          onSelectRow(rowId);
          return;
        }
        lastTapRef.current = { id, time: now };
      },
    }),
    [onSelectRow, selectRow]
  );
}

export const TABLE_SELECT_HINT_IDLE =
  "Double-click or double-tap a row to multi-select. You can also click a serial number.";

export const TABLE_SELECT_HINT_ACTIVE =
  "Click a checkbox or double-tap a row to toggle. Use the S.No header to select this page.";
